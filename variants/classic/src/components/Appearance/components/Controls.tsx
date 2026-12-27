import styled, { css } from 'styled-components';

// Small form controls of the outfit, starter outfit and face code sections

const field = css`
  width: 100%;
  min-width: 0;

  padding: 6px 8px;

  font-family: inherit;
  font-size: 13px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 1);

  border: none;
  border-radius: 2px;
  outline: 0;

  background: rgba(23, 23, 23, 0.5);

  &:focus {
    background: rgba(23, 23, 23, 0.8);
  }
`;

export const TextInput = styled.input`
  ${field}
  flex: 1;
`;

export const TextArea = styled.textarea`
  ${field}
  height: 90px;

  resize: none;
  font-family: monospace;
  font-size: 11px;
  word-break: break-all;
`;

export const ActionButton = styled.button`
  min-height: 30px;

  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 6px;

  padding: 0 10px;

  font-family: inherit;
  font-size: 13px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.9);

  border: none;
  border-radius: 2px;
  outline: 0;

  background: rgba(23, 23, 23, 0.5);
  cursor: pointer;

  &:hover:not(:disabled) {
    color: rgba(${props => props.theme.fontColorHover || '255, 255, 255'}, 1);
    background: rgba(${props => props.theme.primaryBackground || '0, 0, 0'}, 0.9);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

export const Row = styled.div`
  width: 100%;

  display: flex;
  align-items: center;
  gap: 6px;

  & + & {
    margin-top: 6px;
  }
`;

export const OutfitName = styled.span`
  min-width: 0;

  flex: 1;

  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Badge = styled.small`
  flex-shrink: 0;

  padding: 2px 6px;

  font-size: 11px;
  border-radius: 2px;

  background: rgba(${props => props.theme.primaryBackground || '0, 0, 0'}, 0.6);
`;

export const Hint = styled.small`
  width: 100%;

  font-size: 12px;
  font-weight: 200;
`;

export const StatusText = styled.small<{ $ok: boolean }>`
  width: 100%;

  margin-top: 6px;

  font-size: 12px;
  color: ${({ $ok }) => ($ok ? 'rgb(105, 219, 124)' : 'rgb(255, 107, 107)')};
`;
