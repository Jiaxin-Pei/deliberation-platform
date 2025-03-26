export type ModuleType = 'text' | 'likert' | 'select' | 'distribution' | 'vote' | 'plaintext' | 'ai_chatbot';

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
}

export interface DistributionModule extends ModuleBase {
  type: 'distribution';
  sourceLikertModule?: string;
  showDistributionPlot?: boolean;
  initialDistribution?: Record<string, number>;
}

export interface VoteModule extends ModuleBase {
  type: 'vote';
  upvoteEnabled: boolean;
  downvoteEnabled: boolean;
  neutralEnabled: boolean;
}

export interface PlainTextModule extends ModuleBase {
  type: 'plaintext';
  content: string;
  variant?: 'default' | 'info' | 'warning' | 'success';
}

export interface AIChatbotModule extends ModuleBase {
  type: 'ai_chatbot';
  maxRounds: number;
  modelType: string;
  systemPrompt: string;
  apiKeyField?: string;
}

export type Module = 
  | TextModule 
  | LikertModule 
  | SelectModule 
  | DistributionModule 
  | VoteModule
  | PlainTextModule
  | AIChatbotModule;

export interface DeliberationConfig {
  modules: Module[];
  totalPages: number;
} 