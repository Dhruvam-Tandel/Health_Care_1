const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// Configure AWS
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1'
});

const s3 = new AWS.S3();
const bucketName = process.env.AWS_S3_BUCKET || 'healthvault-storage';

const uploadFile = async (file, patientId, recordType, options = {}) => {
  try {
    const patientFolder = (options.patientName || patientId).replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_');
    const diseaseFolder = (options.diseaseName || recordType || 'general').replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_');
    const fileExtension = path.extname(file.originalname);
    const fileName = `${uuidv4()}${fileExtension}`;
    const s3Key = `patients/${patientFolder}/${diseaseFolder}/${fileName}`;

    const uploadParams = {
      Bucket: bucketName,
      Key: s3Key,
      Body: file.buffer,
      ContentType: file.mimetype,
      Metadata: {
        'original-name': file.originalname,
        'patient-id': patientId,
        'record-type': recordType,
        'uploaded-at': new Date().toISOString()
      }
    };

    const result = await s3.upload(uploadParams).promise();

    return {
      fileName: fileName,
      originalName: file.originalname,
      fileType: file.mimetype,
      fileSize: file.size,
      s3Key: s3Key,
      s3Url: result.Location
    };
  } catch (error) {
    console.error('S3 upload error:', {
      message: error.message,
      code: error.code,
      time: error.time,
    });
    // Surface more meaningful error detail to caller
    const message = error.code === 'CredentialsError' || error.code === 'InvalidAccessKeyId'
      ? 'Invalid AWS credentials'
      : error.code === 'AccessDenied'
        ? 'S3 access denied. Check bucket policy and permissions'
        : error.message || 'File upload failed';
    const err = new Error(message);
    err.code = error.code;
    throw err;
  }
};

const getSignedDownloadUrl = async (s3Key, expiresIn = 3600) => {
  try {
    const params = {
      Bucket: bucketName,
      Key: s3Key,
      Expires: expiresIn
    };

    const signedUrl = await s3.getSignedUrlPromise('getObject', params);
    return signedUrl;
  } catch (error) {
    console.error('S3 signed URL generation error:', error);
    throw new Error('Failed to generate download URL');
  }
};

const getSignedUploadUrl = async (s3Key, contentType, expiresIn = 3600) => {
  try {
    const params = {
      Bucket: bucketName,
      Key: s3Key,
      ContentType: contentType,
      Expires: expiresIn
    };

    const signedUrl = await s3.getSignedUrlPromise('putObject', params);
    return signedUrl;
  } catch (error) {
    console.error('S3 signed upload URL generation error:', error);
    throw new Error('Failed to generate upload URL');
  }
};

const deleteFile = async (s3Key) => {
  try {
    const params = {
      Bucket: bucketName,
      Key: s3Key
    };

    await s3.deleteObject(params).promise();
    return true;
  } catch (error) {
    console.error('S3 delete error:', error);
    throw new Error('File deletion failed');
  }
};

const listPatientFiles = async (patientId, prefix = '') => {
  try {
    const params = {
      Bucket: bucketName,
      Prefix: `patients/${patientId}/${prefix}`,
      MaxKeys: 1000
    };

    const result = await s3.listObjectsV2(params).promise();
    return result.Contents || [];
  } catch (error) {
    console.error('S3 list files error:', error);
    throw new Error('Failed to list files');
  }
};

const getFileMetadata = async (s3Key) => {
  try {
    const params = {
      Bucket: bucketName,
      Key: s3Key
    };

    const result = await s3.headObject(params).promise();
    return {
      contentType: result.ContentType,
      contentLength: result.ContentLength,
      lastModified: result.LastModified,
      metadata: result.Metadata
    };
  } catch (error) {
    console.error('S3 metadata error:', error);
    throw new Error('Failed to get file metadata');
  }
};

const copyFile = async (sourceKey, destinationKey) => {
  try {
    const params = {
      Bucket: bucketName,
      CopySource: `${bucketName}/${sourceKey}`,
      Key: destinationKey
    };

    await s3.copyObject(params).promise();
    return true;
  } catch (error) {
    console.error('S3 copy error:', error);
    throw new Error('File copy failed');
  }
};

const generatePresignedUrl = async (operation, s3Key, options = {}) => {
  try {
    const params = {
      Bucket: bucketName,
      Key: s3Key,
      Expires: options.expiresIn || 3600,
      ...options
    };

    const signedUrl = await s3.getSignedUrlPromise(operation, params);
    return signedUrl;
  } catch (error) {
    console.error('S3 presigned URL generation error:', error);
    throw new Error('Failed to generate presigned URL');
  }
};

const validateFileType = (mimetype) => {
  const allowedTypes = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/csv'
  ];

  return allowedTypes.includes(mimetype);
};

const validateFileSize = (size, maxSize = 10 * 1024 * 1024) => { // 10MB default
  return size <= maxSize;
};

module.exports = {
  uploadFile,
  getSignedDownloadUrl,
  getSignedUploadUrl,
  deleteFile,
  listPatientFiles,
  getFileMetadata,
  copyFile,
  generatePresignedUrl,
  validateFileType,
  validateFileSize
}; 