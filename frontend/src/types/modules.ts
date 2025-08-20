export type ModuleType = 'text' | 'likert' | 'select' | 'distribution' | 'plaintext' | 'ai_chatbot' | 'face_of_crowd' | 'comment_voting';

export interface Page {
  id: string;
  title: string;
  order: number;
  modules: string[];
  randomizeModules?: boolean;
}

export interface ModuleBase {
  id: string;
  type: ModuleType;
  title: string;
  description?: string;
  required: boolean;
  pageIndex: number;
}

export interface TextModule extends ModuleBase {
  type: 'text';
  minLength?: number;
  maxLength?: number;
  placeholder?: string;
}

export interface LikertModule extends ModuleBase {
  type: 'likert';
  minLabel: string;
  maxLabel: string;
  steps: number;
}

export interface SelectModule extends ModuleBase {
  type: 'select';
  options: string[];
  multiple: boolean;
  maxSelections?: number;
  randomizeOptions?: boolean;
}

export interface DistributionModule extends ModuleBase {
  type: 'distribution';
  sourceLikertModule?: string;
  showDistributionPlot?: boolean;
  initialDistribution?: Record<string, number>;
  chartType?: 'bar' | 'pie' | 'line' | 'area';
  showLegend?: boolean;
  responseThreshold?: number;
  fallbackBehavior?: 'hide' | 'normal';
  sourceSelectModule?: string; // For future extensibility to support select modules
}

export interface PlainTextModule extends ModuleBase {
  type: 'plaintext';
  content: string;
  variant?: 'default' | 'info' | 'warning' | 'success';
}

export interface AIChatbotModule extends ModuleBase {
  type: 'ai_chatbot';
  maxRounds: number;
  minRounds?: number;
  modelType: string;
  systemPrompt: string;
  apiKeyField?: string;
  useGlobalApiKey?: string;
}

export interface FaceOfCrowdModule extends ModuleBase {
  type: 'face_of_crowd';
  sourceLikertModule: string;
  showLegend?: boolean;
  chartType?: 'bar' | 'pie' | 'line' | 'area';
  responseThreshold?: number;
  fallbackBehavior?: 'hide' | 'normal';
}

export interface SeedComment {
  id: string;
  text: string;
  userId: string;
  createdAt: string;
  likertValue?: number;
  metadata?: Record<string, any>;
}

export interface CommentVotingModule extends ModuleBase {
  type: 'comment_voting';
  sourceTextModule: string;
  sourceLikertModule?: string;
  sortOrder?: 'time' | 'opinion' | 'random';
  minCommentsToVote?: number;
  approveLabel?: string;
  disapproveLabel?: string;
  passLabel?: string;
  commentsPerPage?: number;
  seedComments?: SeedComment[];
}

export type Module = 
  | TextModule 
  | LikertModule 
  | SelectModule 
  | DistributionModule 
  | PlainTextModule
  | AIChatbotModule
  | FaceOfCrowdModule
  | CommentVotingModule;

export interface DeliberationConfig {
  modules: Module[];
  pages?: Page[];
  totalPages: number;
  apiKeys?: Record<string, string>;
  space?: {
    enabled: boolean;
    title: string;
    description: string;
    modules: SpaceModule[];
    accessControl: {
      type: 'public' | 'group_code' | 'individual_participation_code';
      groups: Array<{
        id: string;
        name: string;
        code: string;
      }>;
    };
  };
}

export interface SpaceModule {
  id: string;
  type: 'response_status' | 'comments' | 'opinion_distribution' | 'response_timeline';
  title: string;
  enabled: boolean;
  order: number;
  config?: {
    // For comments module
    sourceTextModuleId?: string;
    maxComments?: number;
    sortBy?: 'votes' | 'time' | 'random';
    
    // For opinion_distribution module
    sourceLikertModuleId?: string;
    sourceSelectModuleId?: string;
    chartType?: 'pie' | 'bar' | 'doughnut';
    showPercentages?: boolean;
    
    // For response_timeline module
    timeGranularity?: 'hour' | 'day' | 'week';
    showCumulative?: boolean;
    
    // For response_status module
    showResponseRate?: boolean;
    showAverageTime?: boolean;
    
    // Common config
    width?: 'half' | 'full';
    height?: 'small' | 'medium' | 'large';
  };
} 