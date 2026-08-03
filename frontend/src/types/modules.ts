export type ModuleType = 'text' | 'likert' | 'select' | 'distribution' | 'plaintext' | 'ai_chatbot' | 'face_of_crowd' | 'comment_voting';

// Display mode types for pages
export type PageDisplayMode = 'all-at-once' | 'one-by-one';

// Action condition types
export type ActionConditionType = 'random_seed' | 'module_state' | 'always' | 'never';
export type ActionType = 'hidden' | 'disabled' | 'display';

export interface BaseActionCondition {
  id: string;
  type: ActionConditionType;
  action: ActionType;
  elseAction?: ActionType; // Optional else action when condition is false
}

export interface RandomSeedCondition extends BaseActionCondition {
  type: 'random_seed';
  probability: number; // 0-1, probability of condition being true
}



export interface ModuleStateCondition extends BaseActionCondition {
  type: 'module_state';
  targetModuleId: string;
  expectedState: 'displayed' | 'hidden' | 'disabled' | 'completed' | 'has_value' | 'value_equals';
  expectedValue?: string;
}

export interface AlwaysCondition extends BaseActionCondition {
  type: 'always';
}

export interface NeverCondition extends BaseActionCondition {
  type: 'never';
}

export type ActionCondition =
  | RandomSeedCondition
  | ModuleStateCondition
  | AlwaysCondition
  | NeverCondition;

export interface Page {
  id: string;
  title: string;
  order: number;
  modules: string[];
  randomizeModules?: boolean;
  minimumTimeSeconds?: number;
  displayMode?: PageDisplayMode; // Default is 'all-at-once'
}

export interface ModuleBase {
  id: string;
  type: ModuleType;
  title: string;
  description?: string;
  required: boolean;
  pageIndex: number;
  actionConditions?: ActionCondition[];
}

export interface TextModule extends ModuleBase {
  type: 'text';
  minLength?: number;
  maxLength?: number;
  placeholder?: string;
  banCopyPaste?: boolean;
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
  sortOrder?: 'time' | 'opinion' | 'random' | 'votes_asc' | 'votes_desc' | 'score_asc' | 'score_desc';
  minCommentsToVote?: number;
  approveLabel?: string;
  disapproveLabel?: string;
  passLabel?: string;
  commentsPerPage?: number;
  seedComments?: SeedComment[];
  displayVoteStats?: string[]; // Which vote statistics to display: ["approve", "disapprove", "pass", "approval_rate", "score", "total"]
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
  showReview?: boolean;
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
  type: 'response_status' | 'comments' | 'opinion_distribution' | 'response_timeline' | 'ai_summary' | 'pure_display';
  title: string;
  enabled: boolean;
  order: number;
  config?: {
    // For comments module
    sourceTextModuleId?: string;
    maxComments?: number;
    sortBy?: 'votes' | 'time' | 'random' | 'votes_asc' | 'votes_desc' | 'score_asc' | 'score_desc';
    displayVoteStats?: string[]; // Which vote statistics to display: ["approve", "disapprove", "pass", "approval_rate", "score", "total"]

    // Summarization settings for comments module
    enableSummarization?: boolean;
    summarizationModel?: string; // LLM model to use (e.g., 'gpt-4', 'gpt-3.5-turbo', 'gpt-5-latest')
    summarizationSystemPrompt?: string; // Custom system prompt for summarization
    includeVoteStatsInSummary?: boolean; // Whether to include voting statistics in the summary
    useGlobalApiKey?: string; // Key name of global API key to use for summarization
    apiKeyField?: string; // Custom API key for summarization

    // For ai_summary module
    aiSummaryModel?: string; // LLM model to use for AI summary
    aiSummarySystemPrompt?: string; // System prompt for AI summary
    allowSystemPromptEdit?: boolean; // Allow public users to edit system prompt before generating summary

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

    // For pure_display module
    content?: string;
    variant?: 'default' | 'info' | 'warning' | 'success';

    // Common config
    width?: 'half' | 'full';
    height?: 'small' | 'medium' | 'large';
  };
}
