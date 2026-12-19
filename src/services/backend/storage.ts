import { requireSupabase } from './client';

export async function uploadFile(bucket: string, path: string, file: File | Blob) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false });
  if (error) throw error;
  return data;
}

export async function createSignedUrl(bucket: string, path: string, expiresIn = 3600) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

export async function removeFile(bucket: string, path: string) {
  const supabase = requireSupabase();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw error;
}
