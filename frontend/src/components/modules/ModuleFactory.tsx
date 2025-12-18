import React from 'react';
import { Module, ModuleBase } from '../../types/modules';
import TextModule from './TextModule';
import LikertModule from './LikertModule';
import SelectModule from './SelectModule';
import DistributionModule from './DistributionModule';
import PlainTextModule from './PlainTextModule';
import AIChatbotModule from './AIChatbotModule';
import FaceOfCrowdModule from './FaceOfCrowdModule';
import CommentVotingModule from './CommentVotingModule';

interface ModuleFactoryProps {
  module: Module;
  onDelete: (id: string) => void;
  onUpdateId?: (oldId: string, newId: string) => boolean;
  onUpdateModule?: (updatedModule: ModuleBase) => void;
  isEditing?: boolean;
  isDragging?: boolean;
  isDisabled?: boolean;
  value?: any;
  onChange?: (value: any) => void;
  comments?: any[];
  onVote?: (commentId: string, voteType: 'up' | 'down' | 'neutral') => void;
  moduleValues?: Record<string, any>;
  moduleReferences?: Record<string, any>;
  existingModuleIds?: string[];
  existingModules?: Module[];
  showDebug?: boolean;
  apiKeys?: Record<string, string>;
  deliberationId?: string;
}

const ModuleFactory: React.FC<ModuleFactoryProps> = ({
  module,
  onDelete,
  onUpdateId,
  onUpdateModule,
  isEditing,
  isDragging = false,
  isDisabled = false,
  value,
  onChange,
  comments,
  onVote,
  moduleValues = {},
  moduleReferences = {},
  existingModuleIds = [],
  existingModules = [],
  showDebug = false,
  apiKeys = {},
  deliberationId
}) => {
  // Common props for all module types
  const baseProps = {
    onDelete,
    onUpdateId,
    onUpdateModule,
    isEditing,
    isDragging,
    isDisabled,
    moduleValues: moduleReferences || moduleValues,
    existingModuleIds,
    existingModules,
    showDebug
  };

  switch (module.type) {
    case 'text':
      return (
        <TextModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    case 'likert':
      return (
        <LikertModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    case 'select':
      return (
        <SelectModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    case 'distribution':
      return (
        <DistributionModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    case 'plaintext':
      return (
        <PlainTextModule
          module={module}
          {...baseProps}
          showDebug={showDebug}
        />
      );
    
    case 'ai_chatbot':
      return (
        <AIChatbotModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
          moduleValues={moduleValues}
          apiKeys={apiKeys}
          deliberationId={deliberationId}
        />
      );
    
    case 'face_of_crowd':
      return (
        <FaceOfCrowdModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    case 'comment_voting':
      return (
        <CommentVotingModule
          module={module}
          {...baseProps}
          value={value}
          onChange={onChange}
        />
      );
    
    default:
      return null;
  }
};

export default ModuleFactory; 