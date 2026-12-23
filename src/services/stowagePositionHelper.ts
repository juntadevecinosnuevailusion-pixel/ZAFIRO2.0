import { StowagePosition, StowageOrientation } from '../types';

export interface PalletGroupInput {
  id: string;
  name: string;
  quantity: number;
  baseWidth: number;  // e.g. 1.00
  baseLength: number; // e.g. 1.20
  orientation: StowageOrientation;
  palletTypeId?: string;
}

export class StowagePositionHelper {
  /**
   * Toggles orientation between PUNTA and ESPEJO, swapping width and length
   * while keeping the pallet safely within container lateral walls.
   */
  public static toggleOrientation(
    pos: StowagePosition,
    usableWidth: number = 2.35,
    usableLength: number = 12.03
  ): StowagePosition {
    const targetOrientation: StowageOrientation = pos.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA';
    const newWidth = Number(pos.length.toFixed(3));
    const newLength = Number(pos.width.toFixed(3));

    let newX = pos.x;

    // Preserve alignment intent
    const isFlushRight = Math.abs((pos.x + pos.width) - usableWidth) <= 0.05 || (pos.column === 2 && pos.x > 0.5);
    const isCentered = pos.column === 3 || (pos.x > 0.05 && !isFlushRight);

    if (isFlushRight) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    } else if (isCentered) {
      newX = Number(Math.max(0, (usableWidth - newWidth) / 2).toFixed(3));
    } else {
      newX = 0.00; // Flush left
    }

    // Safety bounds
    if (newX + newWidth > usableWidth) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    }
    let newY = pos.y;
    if (newY + newLength > usableLength) {
      newY = Number(Math.max(0, usableLength - newLength).toFixed(3));
    }

    return {
      ...pos,
      width: newWidth,
      length: newLength,
      orientation: targetOrientation,
      x: newX,
      y: newY,
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Shifts a pallet left, center, right, or by step.
   */
  public static shiftPallet(
    pos: StowagePosition,
    alignment: 'LEFT' | 'CENTER' | 'RIGHT' | 'NUDGE_LEFT' | 'NUDGE_RIGHT',
    step: number = 0.05,
    usableWidth: number = 2.35
  ): StowagePosition {
    let targetX = pos.x;
    let targetColumn = pos.column || 1;

    const maxX = Number(Math.max(0, usableWidth - pos.width).toFixed(3));

    switch (alignment) {
      case 'LEFT':
        targetX = 0.00;
        targetColumn = 1;
        break;
      case 'CENTER':
        targetX = Number(Math.max(0, (usableWidth - pos.width) / 2).toFixed(3));
        targetColumn = 3;
        break;
      case 'RIGHT':
        targetX = maxX;
        targetColumn = 2;
        break;
      case 'NUDGE_LEFT':
        targetX = Number(Math.max(0, pos.x - step).toFixed(3));
        break;
      case 'NUDGE_RIGHT':
        targetX = Number(Math.min(maxX, pos.x + step).toFixed(3));
        break;
    }

    return {
      ...pos,
      x: targetX,
      column: targetColumn,
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Sets custom dimensions for a pallet position (e.g. 0.90 x 1.00 m or 1.00 x 1.20 m).
   */
  public static changeDimensions(
    pos: StowagePosition,
    newBaseWidth: number,
    newBaseLength: number,
    palletTypeId?: string,
    usableWidth: number = 2.35,
    usableLength: number = 12.03
  ): StowagePosition {
    const isPunta = pos.orientation === 'PUNTA';
    const newWidth = Number((isPunta ? newBaseWidth : newBaseLength).toFixed(3));
    const newLength = Number((isPunta ? newBaseLength : newBaseWidth).toFixed(3));

    let newX = pos.x;
    if (pos.column === 2 || pos.x > 0.5) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    } else if (pos.column === 3) {
      newX = Number(Math.max(0, (usableWidth - newWidth) / 2).toFixed(3));
    } else {
      newX = 0.00;
    }

    if (newX + newWidth > usableWidth) {
      newX = Number(Math.max(0, usableWidth - newWidth).toFixed(3));
    }

    return {
      ...pos,
      width: newWidth,
      length: newLength,
      x: newX,
      palletTypeId: palletTypeId || pos.palletTypeId,
      updatedAt: new Date().toISOString()
    };
  }

  /**
   * Recalculates all rows along Y axis so that pallets contact each other with gap = 0,
   * respecting row heights based on the maximum length in each row.
   */
  public static recalculateContinuousY(
    positions: StowagePosition[],
    startY: number = 0.02
  ): StowagePosition[] {
    if (positions.length === 0) return [];

    // Group positions by row
    const rowMap = new Map<number, StowagePosition[]>();
    positions.forEach(p => {
      const row = p.row || 1;
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(p);
    });

    // Sort row keys
    const sortedRows = Array.from(rowMap.keys()).sort((a, b) => a - b);
    let curY = startY;
    const result: StowagePosition[] = [];

    sortedRows.forEach(rowNum => {
      const rowPallets = rowMap.get(rowNum)!;
      const maxLen = Math.max(...rowPallets.map(p => p.length));

      rowPallets.forEach(p => {
        result.push({
          ...p,
          y: Number(curY.toFixed(3)),
          updatedAt: new Date().toISOString()
        });
      });

      curY = Number((curY + maxLen).toFixed(3));
    });

    return result;
  }

  /**
   * Generates physical stowage positions from multiple pallet groups
   * (e.g. 20 pallets of 1.0x1.2 + 1 pallet of 0.9x1.0).
   */
  public static generateMixedStowagePositions(
    groups: PalletGroupInput[],
    containerWidth: number = 2.35,
    startY: number = 0.02
  ): StowagePosition[] {
    const items: Array<{
      groupName: string;
      palletTypeId?: string;
      baseWidth: number;
      baseLength: number;
      orientation: StowageOrientation;
    }> = [];

    // Flatten groups into individual pallet items
    groups.forEach(g => {
      for (let i = 0; i < g.quantity; i++) {
        items.push({
          groupName: g.name,
          palletTypeId: g.palletTypeId,
          baseWidth: g.baseWidth,
          baseLength: g.baseLength,
          orientation: g.orientation
        });
      }
    });

    const totalSlots = items.length;
    const positions: StowagePosition[] = [];
    let curY = startY;

    for (let i = 0; i < totalSlots; i += 2) {
      const slot1 = i + 1;
      const slot2 = i + 2 <= totalSlots ? i + 2 : null;
      const row = Math.floor(i / 2) + 1;

      const item1 = items[i];
      const p1W = item1.orientation === 'PUNTA' ? item1.baseWidth : item1.baseLength;
      const p1L = item1.orientation === 'PUNTA' ? item1.baseLength : item1.baseWidth;
      const code1 = `P${slot1 < 10 ? '0' : ''}${slot1}`;

      if (slot2 === null) {
        // Odd single pallet at the end (remate door) -> centered along width
        const centeredX = Number(((containerWidth - p1W) / 2).toFixed(3));
        positions.push({
          id: `pos-${crypto.randomUUID()}`,
          positionCode: code1,
          palletTypeId: item1.palletTypeId,
          row,
          column: 3,
          x: Math.max(0, centeredX),
          y: Number(curY.toFixed(3)),
          width: Number(p1W.toFixed(3)),
          length: Number(p1L.toFixed(3)),
          orientation: item1.orientation,
          status: 'VACIA',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        curY = Number((curY + p1L).toFixed(3));
      } else {
        const item2 = items[i + 1];
        const p2W = item2.orientation === 'PUNTA' ? item2.baseWidth : item2.baseLength;
        const p2L = item2.orientation === 'PUNTA' ? item2.baseLength : item2.baseWidth;
        const code2 = `P${slot2 < 10 ? '0' : ''}${slot2}`;

        // Pallet 1: Flush left (x = 0)
        positions.push({
          id: `pos-${crypto.randomUUID()}`,
          positionCode: code1,
          palletTypeId: item1.palletTypeId,
          row,
          column: 1,
          x: 0.00,
          y: Number(curY.toFixed(3)),
          width: Number(p1W.toFixed(3)),
          length: Number(p1L.toFixed(3)),
          orientation: item1.orientation,
          status: 'VACIA',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        // Pallet 2: Flush right (x = containerWidth - p2W)
        const rightX = Number(Math.max(0, containerWidth - p2W).toFixed(3));
        positions.push({
          id: `pos-${crypto.randomUUID()}`,
          positionCode: code2,
          palletTypeId: item2.palletTypeId,
          row,
          column: 2,
          x: rightX,
          y: Number(curY.toFixed(3)),
          width: Number(p2W.toFixed(3)),
          length: Number(p2L.toFixed(3)),
          orientation: item2.orientation,
          status: 'VACIA',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        curY = Number((curY + Math.max(p1L, p2L)).toFixed(3));
      }
    }

    return positions;
  }
}
