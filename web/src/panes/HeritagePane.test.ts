import { describe, expect, it } from 'vitest';
import { parentChange } from './HeritagePane';

describe('parentChange', () => {
  it('moves the skin parent with the face parent while they are linked', () => {
    expect(parentChange('First', 21, true)).toEqual({ shapeFirst: 21, skinFirst: 21 });
    expect(parentChange('Third', 3, true)).toEqual({ shapeThird: 3, skinThird: 3 });
  });

  it('changes only the face once the skin was picked apart', () => {
    expect(parentChange('Second', 4, false)).toEqual({ shapeSecond: 4 });
  });
});
