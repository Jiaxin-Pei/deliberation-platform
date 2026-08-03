import {
  ActionCondition,
  RandomSeedCondition,
  ModuleStateCondition,
  Module,
  ActionType,
} from '../types/modules';

// Interface for module state information
export interface ModuleState {
  id: string;
  value?: any;
  isDisplayed: boolean;
  isHidden: boolean;
  isDisabled: boolean;
  isCompleted: boolean;
  hasValue: boolean;
}

// Interface for evaluation context
export interface EvaluationContext {
  moduleStates: Record<string, ModuleState>;
  currentTime?: Date;
  participantId?: string;
  sessionId?: string;
  currentModuleId?: string;
}

// Simple seeded random number generator
export class SeededRandom {
  private seed: number;

  constructor(seed: string | number) {
    this.seed = typeof seed === 'string' ? this.hashCode(seed) : seed;
  }

  private hashCode(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  next(): number {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
}

function matchesExpectedValue(actualValue: any, expectedValue?: string): boolean {
  if (expectedValue === undefined || expectedValue === null) {
    return false;
  }

  if (Array.isArray(actualValue)) {
    return actualValue.some(value => String(value) === expectedValue);
  }

  return String(actualValue) === expectedValue;
}

// Evaluate a single condition
export function evaluateCondition(
  condition: ActionCondition,
  context: EvaluationContext
): boolean {
  switch (condition.type) {
    case 'always':
      return true;

    case 'never':
      return false;

    case 'random_seed': {
      const randomCondition = condition as RandomSeedCondition;
      
      // Use seeded random based on sessionId, moduleId, and condition id for consistency
      if (context.sessionId && context.currentModuleId) {
        const seedString = `${context.sessionId}_${context.currentModuleId}_${condition.id}`;
        const seededRandom = new SeededRandom(seedString);
        return seededRandom.next() < randomCondition.probability;
      }
      
      // Fallback to Math.random if context is missing
      return Math.random() < randomCondition.probability;
    }



    case 'module_state': {
      const moduleCondition = condition as ModuleStateCondition;
      const moduleState = context.moduleStates[moduleCondition.targetModuleId];
      
      if (!moduleState) {
        return false; // Module not found
      }

      switch (moduleCondition.expectedState) {
        case 'displayed':
          return moduleState.isDisplayed;
        case 'hidden':
          return moduleState.isHidden;
        case 'disabled':
          return moduleState.isDisabled;
        case 'completed':
          return moduleState.isCompleted;
        case 'has_value':
          return moduleState.hasValue;
        case 'value_equals':
          return matchesExpectedValue(moduleState.value, moduleCondition.expectedValue);
        default:
          return false;
      }
    }

    default:
      return false;
  }
}

// Evaluate all conditions for a module and determine the resulting action
export function evaluateModuleConditions(
  module: Module,
  context: EvaluationContext
): ActionType | null {
  if (!module.actionConditions || module.actionConditions.length === 0) {
    return null; // No conditions, default behavior
  }

  // Create module-specific context
  const moduleContext = {
    ...context,
    currentModuleId: module.id
  };

  // Evaluate conditions with OR logic - if any condition is true, apply its action
  for (const condition of module.actionConditions) {
    if (evaluateCondition(condition, moduleContext)) {
      return condition.action;
    } else if (condition.elseAction) {
      return condition.elseAction;
    }
  }

  return null; // No conditions were true, default behavior
}

// Helper function to create module state from module data
export function createModuleState(
  module: Module,
  moduleValues: Record<string, any> = {},
  isDisplayed: boolean = true,
  isDisabled: boolean = false
): ModuleState {
  const value = moduleValues[module.id];
  const hasValue = value !== undefined &&
    value !== null &&
    value !== '' &&
    (!Array.isArray(value) || value.length > 0);

  // Consider a module completed if it has a value and is required, or if it's not required
  const isCompleted = hasValue || !module.required;

  return {
    id: module.id,
    value,
    isDisplayed,
    isHidden: !isDisplayed,
    isDisabled,
    isCompleted,
    hasValue,
  };
}

// Helper function to create evaluation context from modules and values
export function createEvaluationContext(
  modules: Module[],
  moduleValues: Record<string, any> = {},
  moduleVisibility: Record<string, boolean> = {},
  moduleDisabledState: Record<string, boolean> = {},
  participantId?: string,
  sessionId?: string
): EvaluationContext {
  const moduleStates: Record<string, ModuleState> = {};

  for (const module of modules) {
    const isDisplayed = moduleVisibility[module.id] !== false;
    const isDisabled = moduleDisabledState[module.id] === true;
    
    moduleStates[module.id] = createModuleState(
      module,
      moduleValues,
      isDisplayed,
      isDisabled
    );
  }

  return {
    moduleStates,
    currentTime: new Date(),
    participantId,
    sessionId,
  };
}

// Apply conditions to determine module visibility and state
export function applyConditionsToModules(
  modules: Module[],
  moduleValues: Record<string, any> = {},
  participantId?: string,
  sessionId?: string
): {
  moduleVisibility: Record<string, boolean>;
  moduleDisabledState: Record<string, boolean>;
} {
  const moduleVisibility: Record<string, boolean> = {};
  const moduleDisabledState: Record<string, boolean> = {};

  // Initialize all modules as visible and enabled
  modules.forEach(module => {
    moduleVisibility[module.id] = true;
    moduleDisabledState[module.id] = false;
  });

  // Create initial evaluation context
  let context = createEvaluationContext(
    modules,
    moduleValues,
    moduleVisibility,
    moduleDisabledState,
    participantId,
    sessionId
  );

  // Iteratively apply conditions until no changes occur (to handle dependencies)
  let hasChanges = true;
  let iterations = 0;
  const maxIterations = 10; // Prevent infinite loops

  while (hasChanges && iterations < maxIterations) {
    hasChanges = false;
    iterations++;

    for (const module of modules) {
      const action = evaluateModuleConditions(module, context);
      
      if (action) {
        const currentVisibility = moduleVisibility[module.id];
        const currentDisabledState = moduleDisabledState[module.id];

        switch (action) {
          case 'hidden':
            if (currentVisibility !== false) {
              moduleVisibility[module.id] = false;
              hasChanges = true;
            }
            break;
          case 'disabled':
            if (currentDisabledState !== true) {
              moduleDisabledState[module.id] = true;
              hasChanges = true;
            }
            break;
          case 'display':
            if (currentVisibility !== true || currentDisabledState !== false) {
              moduleVisibility[module.id] = true;
              moduleDisabledState[module.id] = false;
              hasChanges = true;
            }
            break;
        }
      }
    }

    // Update context for next iteration if there were changes
    if (hasChanges) {
      context = createEvaluationContext(
        modules,
        moduleValues,
        moduleVisibility,
        moduleDisabledState,
        participantId,
        sessionId
      );
    }
  }

  return {
    moduleVisibility,
    moduleDisabledState,
  };
}
