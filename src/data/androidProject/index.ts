import { gradleAndResourceFiles } from './gradleAndResources';
import { dataLayerFiles } from './dataLayer';
import { speechAndServiceFiles } from './speechAndServices';
import { uiLayerFiles } from './uiLayer';
import { AndroidProjectFile, ProjectCategory } from './types';

export type { AndroidProjectFile, ProjectCategory };

export const ALL_ANDROID_FILES: AndroidProjectFile[] = [
  ...gradleAndResourceFiles,
  ...dataLayerFiles,
  ...speechAndServiceFiles,
  ...uiLayerFiles,
];

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Gradle & Config',
  'Manifest & Resources',
  'Data & Storage',
  'Speech & Services',
  'Compose UI',
];
