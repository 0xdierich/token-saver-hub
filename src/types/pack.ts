export interface PackFileItem {
  name: string;
  path: string;
  description: string;
  meta?: string;
  previewKind?: "code" | "pdf-spec";
  previewPath?: string;
  previewStartLine?: number;
  previewLines?: string[];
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
  agentInstallPrompt?: string;
  zipFileCount?: number;
  zipSizeLabel?: string;
  testCount?: number;
  fileList: PackFileItem[];
  downloadZipUrl: string;
  downloadMdUrl: string;
  downloadPdfUrl: string;
  setupSteps: string[];
  testPrompt: string;
}
