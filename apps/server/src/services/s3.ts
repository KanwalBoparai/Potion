import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import type { Readable } from "stream";

function getClient(): S3Client {
  return new S3Client({
    region: process.env.AWS_REGION ?? "us-east-1",
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });
}

function bucket(): string {
  const b = process.env.S3_BUCKET_NAME;
  if (!b) throw new Error("S3_BUCKET_NAME env var missing");
  return b;
}

export function buildPhotoKey(userId: string, ext: string): string {
  const id = Math.random().toString(36).slice(2, 10);
  return `photos/${userId}/${Date.now()}-${id}.${ext}`;
}

export function buildPhotoUrl(key: string): string {
  const region = process.env.AWS_REGION ?? "us-east-1";
  return `https://${bucket()}.s3.${region}.amazonaws.com/${key}`;
}

// SECURITY NOTE: bucket must have public-read ACL disabled in prod.
// Use a CloudFront distribution + signed URLs for private photo delivery.
// For MVP we use public-read per bucket policy; switch to presigned GETs before launch.
export async function uploadPhoto(
  key: string,
  body: Buffer | Readable,
  contentType: string
): Promise<string> {
  await getClient().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );
  return buildPhotoUrl(key);
}

export async function deletePhoto(key: string): Promise<void> {
  await getClient().send(
    new DeleteObjectCommand({ Bucket: bucket(), Key: key })
  );
}
