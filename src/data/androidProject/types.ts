export type ProjectCategory =
  | 'Gradle & Config'
  | 'Manifest & Resources'
  | 'Data & Storage'
  | 'Speech & Services'
  | 'Compose UI';

export interface AndroidProjectFile {
  path: string;
  category: ProjectCategory;
  language: 'kotlin' | 'xml' | 'gradle' | 'properties' | 'proguard';
  summary: string;
  content: string;
}
