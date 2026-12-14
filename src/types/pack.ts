export interface PackFileItem {
  name: string;
  description: string;
}

export interface Pack {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  postId: string;
  xHandle: string;
  fileList: PackFileItem[];
  downloadZipUrl: string;
  downloadMdUrl: string;
  setupSteps: string[];
  testPrompt: string;
}
