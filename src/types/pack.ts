export interface PackFileItem {
  name: string;
  path: string;
  description: string;
}

export interface Pack {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  gated?: boolean;
  postId: string;
  xHandle: string;
  repoUrl: string;
  zipFileCount?: number;
  downloadZipUrl: string;
  downloadZipSize?: string;
  downloadMdUrl: string;
  downloadPdfUrl: string;
  fileList: PackFileItem[];
  agentInstallPrompt: string;
  setupSteps: string[];
  testPrompt: string;
}
