import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export function validateStudentIdPdf(file) {
  if (!file || typeof file !== "object" || !file.size) {
    return "Student ID PDF is required.";
  }
  if (file.size > MAX_PDF_BYTES) {
    return "PDF must be 5 MB or smaller.";
  }
  const isPdf =
    file.type === "application/pdf" ||
    (typeof file.name === "string" && file.name.toLowerCase().endsWith(".pdf"));
  if (!isPdf) {
    return "Only PDF files are allowed for student ID.";
  }
  return null;
}

export async function uploadStudentIdPdf(file, userId) {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const safeUser = String(userId).replace(/[^a-zA-Z0-9_-]/g, "");

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "campus-events/student-ids",
        resource_type: "raw",
        public_id: `${safeUser}_${Date.now()}`,
        format: "pdf",
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });
}
