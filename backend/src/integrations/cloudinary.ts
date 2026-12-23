import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env, getIntegrationStatus } from '../config/env';

let configured = false;

function ensureCloudinaryConfigured() {
  if (!configured && getIntegrationStatus().cloudinary.configured) {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
    });
    configured = true;
  }
}

export async function uploadFoodImage(params: {
  buffer: Buffer;
  mimetype: string;
  originalName: string;
}): Promise<{ url: string; publicId?: string; storage: 'cloudinary' | 'local' }> {
  if (getIntegrationStatus().cloudinary.configured) {
    ensureCloudinaryConfigured();
    const result = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'atithi-restaurant/menu',
            resource_type: 'image',
            transformation: [{ width: 1200, height: 900, crop: 'limit', quality: 'auto' }],
          },
          (error, res) => {
            if (error || !res) {
              return reject(error || new Error('Cloudinary upload failed'));
            }
            resolve({ secure_url: res.secure_url, public_id: res.public_id });
          }
        );
        stream.end(params.buffer);
      }
    );

    return {
      url: result.secure_url,
      publicId: result.public_id,
      storage: 'cloudinary',
    };
  }

  // Safe local uploads fallback when Cloudinary env vars are not configured
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const ext = params.mimetype === 'image/png' ? '.png' : params.mimetype === 'image/webp' ? '.webp' : '.jpg';
  const safeBase = params.originalName
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 40);
  const filename = `${safeBase || 'dish'}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(uploadsDir, filename);
  await fs.promises.writeFile(fullPath, params.buffer);

  return {
    url: `/uploads/${filename}`,
    storage: 'local',
  };
}
