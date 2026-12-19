import { auth } from "../firebase";
import type {
  AiClassificationResult,
  ComplaintCategory,
  ComplaintPriority,
} from "../types";

async function getBearerHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be signed in to call this service.");
  }
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function verifySessionOnServer(): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  isBootstrapAdmin: boolean;
}> {
  const headers = await getBearerHeader();
  const res = await fetch("/api/auth/verify", { method: "POST", headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to verify session.");
  }
  return data;
}

export async function validateComplaintOnServer(payload: {
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  priority: ComplaintPriority;
}): Promise<{ complaintId: string; referenceCode: string }> {
  const headers = await getBearerHeader();
  const res = await fetch("/api/complaints/validate", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const firstDetail = data.details?.[0]?.message;
    throw new Error(firstDetail || data.error || "Validation failed.");
  }
  return {
    complaintId: data.complaintId,
    referenceCode: data.referenceCode,
  };
}

export async function classifyComplaintWithAI(payload: {
  title: string;
  description: string;
  location: string;
}): Promise<AiClassificationResult> {
  const headers = await getBearerHeader();
  const res = await fetch("/api/ai/classify", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "AI classification failed.");
  }
  return data as AiClassificationResult;
}
