import React, { useState } from 'react';
import { TextField, IconButton, InputAdornment, Tooltip } from '@mui/material';
import { Edit as EditIcon } from '@mui/icons-material';
import { TextFieldProps } from '@mui/material/TextField';
import PopupTextEditor from './PopupTextEditor';
import { ModuleOption } from './ModuleReferenceInput';

interface TextFieldWithPopupEditorProps {
  moduleOptions?: ModuleOption[];
  supportHtml?: boolean;
  supportModuleReferences?: boolean;
}

const TextFieldWithPopupEditor: React.FC<TextFieldWithPopupEditorProps & TextFieldProps> = ({
  moduleOptions = [],
  supportHtml = false,
  supportModuleReferences = false,
  ...textFieldProps
}) => {
  const [isPopupEditorOpen, setIsPopupEditorOpen] = useState(false);

  const handleOpenPopupEditor = () => {
    setIsPopupEditorOpen(true);
  };

  const handleSavePopupEditor = (newValue: string) => {
    if (textFieldProps.onChange) {
      // Create a synthetic event for the onChange handler
      const syntheticEvent = {
        target: { value: newValue },
        currentTarget: { value: newValue }
      } as React.ChangeEvent<HTMLInputElement>;
      textFieldProps.onChange(syntheticEvent);
    }
    setIsPopupEditorOpen(false);
  };

  // Only add popup editor button for multiline text fields or those that support special features
  const shouldShowPopupButton = textFieldProps.multiline || supportHtml || supportModuleReferences;

  return (
    <>
      <TextField
        {...textFieldProps}
        InputProps={{
          ...textFieldProps.InputProps,
          endAdornment: shouldShowPopupButton ? (
            <>
              {textFieldProps.InputProps?.endAdornment}
              <InputAdornment position="end">
                <Tooltip title="Open popup editor">
                  <IconButton 
                    size="small" 
                    onClick={handleOpenPopupEditor}
                    edge="end"
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            </>
          ) : textFieldProps.InputProps?.endAdornment
        }}
      />
      
      {shouldShowPopupButton && (
        <PopupTextEditor
          open={isPopupEditorOpen}
          onClose={() => setIsPopupEditorOpen(false)}
          onSave={handleSavePopupEditor}
          title={`Edit ${textFieldProps.label || 'Text'}`}
          value={textFieldProps.value?.toString() || ''}
          placeholder={textFieldProps.placeholder}
          multiline={textFieldProps.multiline}
          rows={
            textFieldProps.label?.toString().toLowerCase().includes('description') ? 30 :
            typeof textFieldProps.rows === 'number' ? textFieldProps.rows : undefined
          }
          maxLength={typeof textFieldProps.inputProps?.maxLength === 'number' ? textFieldProps.inputProps.maxLength : undefined}
          moduleOptions={moduleOptions}
          helperText={typeof textFieldProps.helperText === 'string' ? textFieldProps.helperText : undefined}
          required={textFieldProps.required}
          supportModuleReferences={supportModuleReferences}
          supportHtml={supportHtml}
        />
      )}
    </>
  );
};

export default TextFieldWithPopupEditor; 