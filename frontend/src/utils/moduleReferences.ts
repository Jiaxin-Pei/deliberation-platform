/**
 * Utility functions for processing module references in text
 */

/**
 * Gets a value from an object using a path string like "a.b.c"
 * @param obj The object to get the value from
 * @param path The dot-notation path to the property
 * @param defaultValue Value to return if path not found
 */
export const getValueByPath = (obj: any, path: string, defaultValue: any = undefined): any => {
  if (!obj || !path) return defaultValue;
  
  try {
    // First, handle array notation with square brackets
    // We'll convert array[0].prop to array.0.prop temporarily
    let normalizedPath = path.replace(/\[(\d+)\]/g, '.$1');
    
    // Handle case where path starts with a dot
    if (normalizedPath.startsWith('.')) {
      normalizedPath = normalizedPath.substring(1);
    }
    
    // Split the path by dots
    const keys = normalizedPath.split('.');
    let current = obj;
    
    // Traverse the path
    for (const key of keys) {
      // If we hit null/undefined, return the default value
      if (current === null || current === undefined) {
        return defaultValue;
      }
      
      // Check if we're accessing a number (array index)
      const index = Number(key);
      if (!isNaN(index) && Array.isArray(current)) {
        // Make sure the index is valid
        if (index < 0 || index >= current.length) {
          return defaultValue;
        }
        current = current[index];
      } else {
        // Regular property access
        current = current[key];
      }
    }
    
    return current === undefined ? defaultValue : current;
  } catch (error) {
    // If any errors occur during property access, return the default value
    console.warn(`Error accessing path ${path}:`, error);
    return defaultValue;
  }
};

/**
 * Gets all available properties of an object with optional prefix
 * Used for generating autocomplete suggestions
 * @param obj The object to get properties from
 * @param prefix Optional prefix for property paths (e.g., "user.")
 * @param maxDepth Maximum depth to traverse (default: 3)
 * @returns Array of property paths with types
 */
export const getAvailableProperties = (
  obj: any, 
  prefix: string = '', 
  maxDepth: number = 3,
  currentDepth: number = 0
): Array<{path: string, type: string, value?: any}> => {
  // Return empty array for null, undefined, or primitive values
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return [{
      path: prefix.slice(0, -1), // Remove trailing dot if present
      type: typeof obj,
      value: obj
    }];
  }
  
  // Check max depth
  if (currentDepth >= maxDepth) {
    return [];
  }
  
  const properties: Array<{path: string, type: string, value?: any}> = [];
  
  // Handle arrays specially
  if (Array.isArray(obj)) {
    // Add the array length property
    properties.push({
      path: `${prefix}length`,
      type: 'number',
      value: obj.length
    });
    
    // Add array indexes as properties
    for (let i = 0; i < Math.min(obj.length, 10); i++) {
      // Add the index itself
      const itemType = typeof obj[i];
      properties.push({
        path: `${prefix}${i}`,
        type: itemType === 'object' ? (Array.isArray(obj[i]) ? 'array' : 'object') : itemType,
        value: obj[i]
      });
      
      // For each array element, get its properties
      if (typeof obj[i] === 'object' && obj[i] !== null && currentDepth < maxDepth - 1) {
        const nestedProps = getAvailableProperties(
          obj[i], 
          `${prefix}${i}.`, 
          maxDepth, 
          currentDepth + 1
        );
        properties.push(...nestedProps);
      }
    }
    
    return properties;
  }
  
  // For objects, get all own properties
  for (const key of Object.keys(obj)) {
    // Skip private properties (starting with _)
    if (key.startsWith('_')) continue;
    
    // Determine the type and add this property
    const propValue = obj[key];
    const propType = typeof propValue;
    
    properties.push({
      path: `${prefix}${key}`,
      type: propType === 'object' ? (Array.isArray(propValue) ? 'array' : 'object') : propType,
      value: propValue
    });
    
    // If it's an object and we haven't reached max depth, get its properties too
    if (typeof propValue === 'object' && propValue !== null && currentDepth < maxDepth - 1) {
      const nestedProps = getAvailableProperties(
        propValue, 
        `${prefix}${key}.`, 
        maxDepth, 
        currentDepth + 1
      );
      properties.push(...nestedProps);
    }
  }
  
  return properties;
};

/**
 * Get specific properties for different module types
 * @param moduleType The type of module
 * @returns Array of property paths specific to this module type
 */
export const getModuleSpecificProperties = (moduleType: string): string[] => {
  switch (moduleType) {
    case 'text':
      return ['value', 'isEmpty'];
    case 'likert':
      return ['value', 'minLabel', 'maxLabel', 'steps'];
    case 'select':
      return ['value', 'options', 'multiple', 'selectedIndex'];
    case 'distribution':
      return ['value', 'options', 'total', 'allocated'];
    case 'vote':
      return ['upvoteEnabled', 'downvoteEnabled', 'neutralEnabled'];
    case 'ai_chatbot':
      return ['value', 'messages', 'round', 'systemPrompt'];
    case 'plaintext':
      return ['content', 'variant'];
    default:
      return [];
  }
};

/**
 * Returns a human-readable type label for a value
 * @param value The value to get the type for
 * @returns String representing the type
 */
export const getHumanReadableType = (value: any): string => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  
  const type = typeof value;
  if (type === 'object') {
    if (Array.isArray(value)) {
      const itemType = value.length > 0 ? typeof value[0] : 'any';
      return `array<${itemType}>`;
    }
    return 'object';
  }
  
  return type;
};

/**
 * Formats a value for display, handling various data types appropriately
 * @param value The value to format
 */
export const formatValue = (value: any): string => {
  if (value === null || value === undefined) {
    return '';
  }
  
  if (typeof value === 'object') {
    if (Array.isArray(value)) {
      // Format arrays in a nice readable way
      return value.join(', ');
    }
    
    // For AI chatbot module values
    if (value.messages && Array.isArray(value.messages)) {
      const userMessages = value.messages.filter((m: any) => m.role === 'user');
      if (userMessages.length > 0) {
        return userMessages[userMessages.length - 1].content;
      }
    }
    
    // For objects, use JSON stringification
    try {
      return JSON.stringify(value);
    } catch (error) {
      return '[Complex Object]';
    }
  }
  
  // For simple types, convert to string
  return String(value);
};

/**
 * Processes text containing module references like {moduleId.property}
 * and replaces them with actual values (plain text version)
 * 
 * @param text The text containing references
 * @param moduleValues The values of all modules
 * @param currentModuleId The ID of the current module (for self-references)
 * @returns Processed text with references replaced by actual values (no HTML)
 */
export const processModuleReferencesPlainText = (
  text: string, 
  moduleValues?: Record<string, any>, 
  currentModuleId?: string
): string => {
  if (!text) return '';
  
  // If no module values provided, return the original text
  if (!moduleValues || Object.keys(moduleValues).length === 0) {
    return text;
  }

  // Function to process a single reference (plain text version)
  const processReference = (reference: string): string => {
    // Handle case where reference might be empty
    if (!reference || reference.trim() === '') {
      return '[Empty reference]';
    }
    
    // Split the reference to get moduleId and property path
    const firstDotIndex = reference.indexOf('.');
    
    // Require property path in references
    if (firstDotIndex === -1) {
      return `[Missing property path: {${reference}}]`;
    }
    
    // Extract moduleId and property path
    let moduleId: string;
    let propertyPath: string;
    
    moduleId = reference.substring(0, firstDotIndex).trim();
    propertyPath = reference.substring(firstDotIndex + 1).trim();
    
    // Handle self-reference
    if (moduleId === "module_id" && currentModuleId) {
      moduleId = currentModuleId;
    }
    
    // Get the module value
    const moduleValue = moduleValues[moduleId];
    if (moduleValue === undefined) {
      return `[Module '${moduleId}' not found]`;
    }
    
    // Get the value using the property path
    const value = getValueByPath(moduleValue, propertyPath);
    
    if (value === undefined) {
      return `[Property '${propertyPath}' not found in module '${moduleId}']`;
    }
    
    // Format the value for display
    const formattedValue = formatValue(value);
    
    // Return only the value without any HTML markup for a valid reference
    return formattedValue;
  };

  // Replace all {moduleId.property} placeholders with actual values
  // Using a manual detection approach to handle nested curly braces properly
  const result = [];
  let textToProcess = text;
  let startIndex = 0;
  let searchStartIndex = 0;
  
  // Function to find matching closing brace
  const findClosingBrace = (str: string, startIdx: number): number => {
    let depth = 1;
    for (let i = startIdx + 1; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1; // No matching closing brace
  };
  
  while (searchStartIndex < textToProcess.length) {
    // Find the next opening brace
    const openingBraceIndex = textToProcess.indexOf('{', searchStartIndex);
    if (openingBraceIndex === -1) {
      // No more opening braces, add the rest of the text
      result.push(textToProcess.substring(startIndex));
      break;
    }
    
    // Add the text before the opening brace
    result.push(textToProcess.substring(startIndex, openingBraceIndex));
    
    // Find the matching closing brace
    const closingBraceIndex = findClosingBrace(textToProcess, openingBraceIndex);
    if (closingBraceIndex === -1) {
      // No matching closing brace, treat the opening brace as text
      result.push('{');
      startIndex = openingBraceIndex + 1;
      searchStartIndex = startIndex;
      continue;
    }
    
    // Extract the reference without the braces
    const reference = textToProcess.substring(openingBraceIndex + 1, closingBraceIndex);
    
    // Process the reference
    result.push(processReference(reference));
    
    // Update indices
    startIndex = closingBraceIndex + 1;
    searchStartIndex = startIndex;
  }
  
  return result.join('');
};

/**
 * Processes text containing module references like {moduleId.property}
 * and replaces them with actual values (HTML version with rich formatting)
 * 
 * @param text The text containing references
 * @param moduleValues The values of all modules
 * @param currentModuleId The ID of the current module (for self-references)
 * @returns Processed text with references replaced by actual values (with HTML)
 */
export const processModuleReferences = (
  text: string, 
  moduleValues?: Record<string, any>, 
  currentModuleId?: string
): string => {
  if (!text) return '';
  
  // If no module values provided, return the original text
  if (!moduleValues || Object.keys(moduleValues).length === 0) {
    return text;
  }

  // Function to process a single reference
  const processReference = (reference: string): string => {
    // Handle case where reference might be empty
    if (!reference || reference.trim() === '') {
      return `<span style="background-color: rgba(255, 152, 0, 0.1); color: #ff9800; padding: 0 4px; border-radius: 4px; border: 1px dashed #ff9800;">[Empty reference]</span>`;
    }
    
    // Split the reference to get moduleId and property path
    const firstDotIndex = reference.indexOf('.');
    
    // Require property path in references
    if (firstDotIndex === -1) {
      // Generate a list of available properties for this module
      let suggestionHtml = '';
      
      // If typing a module ID, show available modules and their properties
      const potentialModuleId = reference.trim();
      const matchingModules = Object.keys(moduleValues)
        .filter(moduleId => 
          moduleId.startsWith(potentialModuleId) || 
          potentialModuleId === 'module_id' ||
          moduleId.toLowerCase().includes(potentialModuleId.toLowerCase()))
        .slice(0, 5); // Limit to 5 suggestions
      
      if (matchingModules.length > 0) {
        suggestionHtml = `<div style="margin-top: 4px; font-size: 12px; color: #1976d2;">
          <div style="font-weight: bold; margin-bottom: 4px;">Complete your reference with a property:</div>
          <div style="background: rgba(25, 118, 210, 0.08); padding: 8px; border-radius: 4px; border: 1px solid rgba(25, 118, 210, 0.2);">`;
        
        for (const moduleId of matchingModules) {
          const actualModuleId = moduleId === 'module_id' && currentModuleId ? currentModuleId : moduleId;
          const module = moduleValues[actualModuleId];
          
          if (module) {
            // Get common properties every module should have
            const commonProps = ['id', 'type', 'title', 'description', 'value'];
            
            // Get specific properties based on module type
            const typeSpecificProps = getModuleSpecificProperties(module.type);
            
            // Get all available properties with types
            const allProps = getAvailableProperties(module)
              .filter(p => !p.path.includes('.')) // Only show top-level props initially
              .map(p => p.path);
            
            // Show the module with its properties
            suggestionHtml += `<div style="margin-bottom: 8px;">
              <div style="font-weight: 500; color: #444; margin-bottom: 4px;">
                ${moduleId} <span style="color: #666; font-size: 11px; font-style: italic;">(${module.type})</span>
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-left: 8px;">`;
              
            // Common properties first (blue)
            commonProps.forEach(prop => {
              if (typeof module === 'object' && module !== null && prop in module) {
                const type = typeof module[prop];
                suggestionHtml += `<span 
                  style="cursor: pointer; background: rgba(25, 118, 210, 0.1); border: 1px solid rgba(25, 118, 210, 0.3); 
                  border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                  title="Type: ${type}"
                  onclick="document.execCommand('insertText', false, '${moduleId}.${prop}')"
                >${prop}</span>`;
              }
            });
            
            // Then type-specific properties (green)
            typeSpecificProps.forEach(prop => {
              if (typeof module === 'object' && module !== null && prop in module && !commonProps.includes(prop)) {
                const type = typeof module[prop];
                suggestionHtml += `<span 
                  style="cursor: pointer; background: rgba(76, 175, 80, 0.1); border: 1px solid rgba(76, 175, 80, 0.3); 
                  border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                  title="Type: ${type}"
                  onclick="document.execCommand('insertText', false, '${moduleId}.${prop}')"
                >${prop}</span>`;
              }
            });
            
            // Show a subset of other properties (purple)
            const otherProps = allProps
              .filter(prop => !commonProps.includes(prop) && !typeSpecificProps.includes(prop))
              .slice(0, 5);
              
            if (otherProps.length > 0) {
              otherProps.forEach(prop => {
                const type = typeof module[prop];
                suggestionHtml += `<span 
                  style="cursor: pointer; background: rgba(156, 39, 176, 0.1); border: 1px solid rgba(156, 39, 176, 0.3); 
                  border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                  title="Type: ${type}"
                  onclick="document.execCommand('insertText', false, '${moduleId}.${prop}')"
                >${prop}</span>`;
              });
              
              // Show more indication if there are more properties
              const totalProps = allProps.length;
              const shownProps = commonProps.length + typeSpecificProps.length + otherProps.length;
              
              if (totalProps > shownProps) {
                suggestionHtml += `<span 
                  style="color: #666; font-size: 11px; padding: 2px 6px;"
                >+${totalProps - shownProps} more</span>`;
              }
            }
            
            suggestionHtml += `</div></div>`;
          }
        }
        
        suggestionHtml += `</div>
          <div style="font-size: 11px; margin-top: 4px; color: #666;">
            Add <code>${matchingModules[0]}.<strong>property</strong></code> to complete your reference
          </div>
        </div>`;
      }
      
      // Show error with suggestions
      return `<span style="background-color: rgba(255, 152, 0, 0.1); color: #ff9800; padding: 0 4px; border-radius: 4px; border: 1px dashed #ff9800;">
        [Missing property path: {${reference}}]
        ${suggestionHtml}
      </span>`;
    }
    
    // Extract moduleId and property path
    let moduleId: string;
    let propertyPath: string;
    
    moduleId = reference.substring(0, firstDotIndex).trim();
    propertyPath = reference.substring(firstDotIndex + 1).trim();
    
    // Handle self-reference
    if (moduleId === "module_id" && currentModuleId) {
      moduleId = currentModuleId;
    }
    
    // Get the module value
    const moduleValue = moduleValues[moduleId];
    if (moduleValue === undefined) {
      // Show suggestions for similar module IDs
      const similarModuleIds = Object.keys(moduleValues)
        .filter(id => 
          id.includes(moduleId) || 
          moduleId.includes(id) ||
          id.toLowerCase().includes(moduleId.toLowerCase()) ||
          moduleId.toLowerCase().includes(id.toLowerCase()))
        .slice(0, 3);
      
      let suggestionHtml = '';
      if (similarModuleIds.length > 0) {
        suggestionHtml = `<div style="margin-top: 4px; font-size: 12px; color: #1976d2;">
          <div style="font-weight: bold;">Did you mean:</div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px;">
            ${similarModuleIds.map(id => 
              `<span 
                style="cursor: pointer; background: rgba(25, 118, 210, 0.1); border: 1px solid rgba(25, 118, 210, 0.3); 
                border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                onclick="document.execCommand('insertText', false, '${id}.${propertyPath}')"
              >${id}.${propertyPath}</span>`
            ).join('')}
          </div>
        </div>`;
      }
      
      // Show module not found error with suggestions
      return `<span style="background-color: rgba(255, 152, 0, 0.1); color: #ff9800; padding: 0 4px; border-radius: 4px; border: 1px dashed #ff9800;">
        [Module '${moduleId}' not found]
        ${suggestionHtml}
      </span>`;
    }
    
    // If we're typing a property path (ends with dot or partial property)
    if (propertyPath.endsWith('.') || 
        (!propertyPath.includes('.') && 
         (typeof moduleValue !== 'object' || moduleValue === null || !(propertyPath in moduleValue)))) {
      // Get all properties with types
      const allProperties = getAvailableProperties(moduleValue);
      
      // Generate property suggestions based on what's been typed so far
      const prefix = propertyPath.endsWith('.') ? propertyPath : '';
      const searchTerm = propertyPath.endsWith('.') ? '' : propertyPath;
      
      // Filter properties matching the search term
      const matchingProps = allProperties
        .filter(p => p.path.startsWith(prefix) && 
                   (!searchTerm || p.path.substring(prefix.length).toLowerCase().includes(searchTerm.toLowerCase())))
        .sort((a, b) => a.path.localeCompare(b.path))
        .slice(0, 10); // Limit to 10 suggestions
      
      let suggestionHtml = '';
      if (matchingProps.length > 0) {
        suggestionHtml = `<div style="margin-top: 4px; font-size: 12px; color: #1976d2;">
          <div style="font-weight: bold; margin-bottom: 4px;">Available properties:</div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; background: rgba(25, 118, 210, 0.08); 
               padding: 8px; border-radius: 4px; border: 1px solid rgba(25, 118, 210, 0.2);">
            ${matchingProps.map(prop => 
              `<span 
                style="cursor: pointer; background: rgba(25, 118, 210, 0.1); border: 1px solid rgba(25, 118, 210, 0.3); 
                border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                title="${getHumanReadableType(prop.value)}"
                onclick="document.execCommand('insertText', false, '${moduleId}.${prop.path}')"
              >${prop.path.substring(prefix.length)}</span>`
            ).join('')}
          </div>
        </div>`;
      }
      
      // Show incomplete path message with suggestions
      return `<span style="background-color: rgba(255, 152, 0, 0.1); color: #ff9800; padding: 0 4px; border-radius: 4px; border: 1px dashed #ff9800;">
        [Incomplete property path: ${propertyPath}]
        ${suggestionHtml}
      </span>`;
    }
    
    // Get the value using the property path
    const value = getValueByPath(moduleValue, propertyPath);
    
    if (value === undefined) {
      // Get all available properties
      const allProperties = getAvailableProperties(moduleValue);
      
      // Find similar properties based on substrings
      const similarProps = allProperties
        .filter(p => 
          p.path.toLowerCase().includes(propertyPath.toLowerCase()) || 
          propertyPath.toLowerCase().includes(p.path.toLowerCase()) ||
          p.path.split('.')[0] === propertyPath.split('.')[0])
        .slice(0, 5);
      
      let suggestionHtml = '';
      if (similarProps.length > 0) {
        suggestionHtml = `<div style="margin-top: 4px; font-size: 12px; color: #1976d2;">
          <div style="font-weight: bold; margin-bottom: 4px;">Did you mean:</div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; background: rgba(25, 118, 210, 0.08);
               padding: 8px; border-radius: 4px; border: 1px solid rgba(25, 118, 210, 0.2);">
            ${similarProps.map(prop => 
              `<span 
                style="cursor: pointer; background: rgba(25, 118, 210, 0.1); border: 1px solid rgba(25, 118, 210, 0.3); 
                border-radius: 4px; padding: 2px 6px; font-family: monospace; font-size: 11px;"
                title="${getHumanReadableType(prop.value)}"
                onclick="document.execCommand('insertText', false, '${moduleId}.${prop.path}')"
              >${prop.path}</span>`
            ).join('')}
          </div>
        </div>`;
      }
      
      // Show property not found error with suggestions
      return `<span style="background-color: rgba(255, 152, 0, 0.1); color: #ff9800; padding: 0 4px; border-radius: 4px; border: 1px dashed #ff9800;">
        [Property '${propertyPath}' not found in module '${moduleId}']
        ${suggestionHtml}
      </span>`;
    }
    
    // Format the value for display
    const formattedValue = formatValue(value);
    
    // Return only the value without any HTML markup for a valid reference
    return formattedValue;
  };

  // Replace all {moduleId.property} placeholders with actual values
  // Using a manual detection approach to handle nested curly braces properly
  const result = [];
  let textToProcess = text;
  let startIndex = 0;
  let searchStartIndex = 0;
  
  // Function to find matching closing brace
  const findClosingBrace = (str: string, startIdx: number): number => {
    let depth = 1;
    for (let i = startIdx + 1; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1; // No matching closing brace
  };
  
  while (searchStartIndex < textToProcess.length) {
    // Find the next opening brace
    const openingBraceIndex = textToProcess.indexOf('{', searchStartIndex);
    if (openingBraceIndex === -1) {
      // No more opening braces, add the rest of the text
      result.push(textToProcess.substring(startIndex));
      break;
    }
    
    // Add the text before the opening brace
    result.push(textToProcess.substring(startIndex, openingBraceIndex));
    
    // Find the matching closing brace
    const closingBraceIndex = findClosingBrace(textToProcess, openingBraceIndex);
    if (closingBraceIndex === -1) {
      // No matching closing brace, treat the opening brace as text
      result.push('{');
      startIndex = openingBraceIndex + 1;
      searchStartIndex = startIndex;
      continue;
    }
    
    // Extract the reference without the braces
    const reference = textToProcess.substring(openingBraceIndex + 1, closingBraceIndex);
    
    // Process the reference
    result.push(processReference(reference));
    
    // Update indices
    startIndex = closingBraceIndex + 1;
    searchStartIndex = startIndex;
  }
  
  return result.join('');
}; 