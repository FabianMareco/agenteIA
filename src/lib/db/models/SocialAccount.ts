import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

// Cuenta de red conectada a un negocio. Los tokens se guardan cifrados (src/lib/crypto.ts).
const socialAccountSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    network: { type: String, enum: ["instagram", "linkedin"], required: true },
    accountId: { type: String, required: true },
    accountName: { type: String, default: "" },
    accessTokenEnc: { type: String, required: true },
    expiresAt: { type: Date },
    scopes: { type: [String], default: [] },
    status: { type: String, enum: ["active", "expired", "error"], default: "active" },
    lastError: { type: String, default: "" },
    lastRefreshAt: { type: Date },
    expiryNotifiedAt: { type: Date },
  },
  { timestamps: true },
);
socialAccountSchema.index({ businessId: 1, network: 1 }, { unique: true });

export type SocialAccountDoc = InferSchemaType<typeof socialAccountSchema>;

export const SocialAccount: Model<SocialAccountDoc> =
  (models.SocialAccount as Model<SocialAccountDoc>) ?? model("SocialAccount", socialAccountSchema);
