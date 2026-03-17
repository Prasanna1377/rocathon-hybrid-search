import dotenv from "dotenv";

dotenv.config();

export const env = {
  DATABASE_URL: process.env.DATABASE_URL || "",
};

if (!env.DATABASE_URL) {
  throw new Error("Missing DATABASE_URL in .env");
}