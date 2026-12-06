const { randomUUID } = require("node:crypto");
const User = require("../model/auth.model");
const { publicUser } = require("./auth.service");
const { apiError } = require("../utils/apiResponse");
const { dobChange } = require("./profile-rules");
function imageProvider() {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret)
    throw apiError(
      503,
      "PROFILE_IMAGE_NOT_CONFIGURED",
      "Profile image storage is not configured.",
    );
  const cloudinary = require("cloudinary").v2;
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
}
async function destroy(provider, id) {
  const result = await provider.uploader.destroy(id, {
    resource_type: "image",
    invalidate: true,
  });
  if (!["ok", "not found"].includes(result.result))
    throw new Error("Cloudinary cleanup rejected");
}
async function cleanup(userId, ids) {
  if (!ids.length) return false;
  let provider;
  try {
    provider = imageProvider();
  } catch {
    return true;
  }
  let pending = false;
  for (const id of ids) {
    try {
      await destroy(provider, id);
      await User.updateOne(
        { _id: userId },
        { $pull: { profileImageCleanup: id } },
      );
    } catch {
      pending = true;
      console.error("Profile image cleanup pending");
    }
  }
  return pending;
}
async function update(user, body) {
  const current = await User.findById(user.id).select(
    "+profileImagePublicId +profileImageCleanup",
  );
  if (!current) throw apiError(404, "ACCOUNT_NOT_FOUND", "Account not found.");
  const changes = {};
  if (body.bio !== undefined) changes.bio = body.bio;
  const dob = dobChange(current.dob, body.dob);
  const filter = { _id: user.id, deletedAt: null };
  if (dob !== undefined) {
    changes.dob = dob;
    filter.dob = null;
  }
  const imageChange = !!body.imageData || body.removeImage === true;
  let provider, uploaded;
  if (imageChange) {
    filter.profileImagePublicId = current.profileImagePublicId || null;
    if (body.imageData) {
      const [header, base64] = body.imageData.split(",");
      const data = Buffer.from(base64, "base64");
      const jpeg =
        header.includes("jpeg") &&
        data[0] === 255 &&
        data[1] === 216 &&
        data[2] === 255;
      const png =
        header.includes("png") &&
        data
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const webp =
        header.includes("webp") &&
        data.subarray(0, 4).toString() === "RIFF" &&
        data.subarray(8, 12).toString() === "WEBP";
      if (data.length > 600 * 1024 || !(jpeg || png || webp))
        throw apiError(
          400,
          "INVALID_IMAGE",
          "Use a JPEG, PNG or WebP image of at most 600 KB.",
        );
      provider = imageProvider();
      const folder =
        (process.env.CLOUDINARY_FOLDER || "fleetflow")
          .replace(/[^a-zA-Z0-9_/-]/g, "")
          .replace(/^\/+|\/+$/g, "") || "fleetflow";
      const id = `${folder}/profiles/${user.id}/${randomUUID()}`;
      try {
        const result = await provider.uploader.upload(body.imageData, {
          resource_type: "image",
          public_id: id,
          overwrite: false,
          invalidate: true,
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
          transformation: [{ width: 512, height: 512, crop: "limit" }],
          timeout: 20000,
        });
        uploaded = result.public_id || id;
        if (!result.secure_url?.startsWith("https://"))
          throw new Error("Invalid image URL");
        changes.profileImage = result.secure_url;
        changes.profileImagePublicId = uploaded;
      } catch (error) {
        try {
          await destroy(provider, uploaded || id);
        } catch {
          console.error("Uncommitted profile image cleanup failed");
        }
        throw apiError(
          503,
          "IMAGE_UPLOAD_FAILED",
          "Image upload failed. Please try again.",
        );
      }
    } else {
      if (current.profileImagePublicId) imageProvider();
      changes.profileImage = "";
      changes.profileImagePublicId = null;
    }
  }
  const updateDoc = { $set: changes };
  if (imageChange && current.profileImagePublicId)
    updateDoc.$addToSet = { profileImageCleanup: current.profileImagePublicId };
  let updated;
  try {
    updated = Object.keys(changes).length
      ? await User.findOneAndUpdate(filter, updateDoc, {
          new: true,
          runValidators: true,
        }).select("+profileImageCleanup")
      : current;
    if (!updated)
      throw apiError(
        409,
        "PROFILE_CHANGED",
        "Your profile changed in another session. Refresh and try again.",
      );
  } catch (error) {
    // Only delete an upload on a confirmed conditional conflict. A database timeout may have committed.
    if (uploaded && error.code === "PROFILE_CHANGED") {
      try {
        await destroy(provider, uploaded);
      } catch {
        console.error("Uncommitted profile image cleanup failed");
      }
    }
    throw error;
  }
  const pending = await cleanup(user.id, updated.profileImageCleanup || []);
  return {
    ...publicUser(updated),
    ...(pending ? { imageCleanupPending: true } : {}),
  };
}
module.exports = { update, cleanup };
