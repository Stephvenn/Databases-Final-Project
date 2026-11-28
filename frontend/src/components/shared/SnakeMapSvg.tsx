import { useState } from "react";
import { Compass, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import {
  PHYSICAL_COLS,
  ROOM_ROWS,
  SPOTS_PER_PHYSICAL_TABLE,
  spotGridPos,
} from "../../data/mockData";
import type { TableSpot, Team } from "../../types/judging";

interface SnakeMapSvgProps {
  tables: TableSpot[];
  teams: Team[];
  focusTable?: number | null;
  focusLabel?: string;
  queueTables?: number[];
  seenTables?: number[];
  compact?: boolean;
  onOpenFull?: () => void;
  onSelectSpot?: (spotNumber: number) => void;
}

/**
 * Interactive SVG snake-ordered floor map modeled after Hack Western's TableMap.
 * Shows physical tables (2 spots each) in snake walking order so judges and
 * participants can immediately locate their table and next stops.
 */
export function SnakeMapSvg({
  tables,
  teams,
  focusTable = null,
  focusLabel = "Your table",
  queueTables = [],
  seenTables = [],
  compact = false,
  onOpenFull,
  onSelectSpot,
}: SnakeMapSvgProps) {
  const [zoom, setZoom] = useState(1);
  const [nearFocus, setNearFocus] = useState(false);

  const teamByTable = new Map(
    teams
      .filter((t) => t.tableNumber !== null)
      .map((t) => [t.tableNumber as number, t]),
  );
  const tableByNumber = new Map(tables.map((t) => [t.number, t]));
  const queueSet = new Set(queueTables);
  const seenSet = new Set(seenTables);

  // Layout geometry
  const spotW = 68;
  const spotH = 54;
  const pairGap = 3;
  const tableGapX = 24;
  const rowGapY = 58;
  const padX = 36;
  const padY = 44;

  const spotCoords = (n: number) => {
    const { row, col } = spotGridPos(n);
    const pairIdx = Math.floor(col / SPOTS_PER_PHYSICAL_TABLE);
    const inPair = col % SPOTS_PER_PHYSICAL_TABLE;
    const x =
      padX +
      pairIdx * (spotW * 2 + pairGap + tableGapX) +
      inPair * (spotW + pairGap);
    const y = padY + row * (spotH + rowGapY);
    return { x, y, cx: x + spotW / 2, cy: y + spotH / 2 };
  };

  const totalW =
    padX * 2 +
    PHYSICAL_COLS * (spotW * 2 + pairGap) +
    (PHYSICAL_COLS - 1) * tableGapX;
  const totalH = padY * 2 + ROOM_ROWS * spotH + (ROOM_ROWS - 1) * rowGapY;

  // Build snake path connecting spots 1 -> 22
  const activeNums = tables
    .filter((t) => t.isActive)
    .map((t) => t.number)
    .sort((a, b) => a - b);

  const pathD = activeNums
    .map((n, i) => {
      const c = spotCoords(n);
      return `${i === 0 ? "M" : "L"} ${c.cx} ${c.cy}`;
    })
    .join(" ");

  // Compute viewBox for zoom / near-me mode
  let vbX = 0;
  let vbY = 0;
  let vbW = totalW;
  let vbH = totalH;

  if (nearFocus && focusTable) {
    const c = spotCoords(focusTable);
    vbW = totalW / 1.9;
    vbH = totalH / 1.9;
    vbX = Math.max(0, Math.min(totalW - vbW, c.cx - vbW / 2));
    vbY = Math.max(0, Math.min(totalH - vbH, c.cy - vbH / 2));
  } else if (zoom > 1) {
    const c = focusTable
      ? spotCoords(focusTable)
      : { cx: totalW / 2, cy: totalH / 2 };
    vbW = totalW / zoom;
    vbH = totalH / zoom;
    vbX = Math.max(0, Math.min(totalW - vbW, c.cx - vbW / 2));
    vbY = Math.max(0, Math.min(totalH - vbH, c.cy - vbH / 2));
  }

  return (
    <div className="flex flex-col gap-2.5">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setNearFocus(false);
                setZoom(1);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                !nearFocus && zoom === 1
                  ? "border-dashboard-action-primary bg-dashboard-bg-highlight text-dashboard-text-active"
                  : "border-dashboard-border-default bg-[#FCFDFE] text-dashboard-text-heavy hover:bg-dashboard-bg-inset"
              }`}
            >
              Whole room
            </button>
            {focusTable && (
              <button
                type="button"
                onClick={() => {
                  setNearFocus((v) => !v);
                  setZoom(1);
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  nearFocus
                    ? "border-dashboard-action-primary bg-dashboard-bg-highlight text-dashboard-text-active"
                    : "border-dashboard-border-default bg-[#FCFDFE] text-dashboard-text-heavy hover:bg-dashboard-bg-inset"
                }`}
              >
                <Compass className="size-3.5" />
                Near table {focusTable}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => {
                setNearFocus(false);
                setZoom((z) => Math.max(1, Math.round((z - 0.35) * 100) / 100));
              }}
              className="flex size-8 items-center justify-center rounded-lg border border-dashboard-border-default bg-[#FCFDFE] text-dashboard-text-heavy hover:bg-dashboard-bg-inset"
            >
              <ZoomOut className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => {
                setNearFocus(false);
                setZoom((z) => Math.min(2.4, Math.round((z + 0.35) * 100) / 100));
              }}
              className="flex size-8 items-center justify-center rounded-lg border border-dashboard-border-default bg-[#FCFDFE] text-dashboard-text-heavy hover:bg-dashboard-bg-inset"
            >
              <ZoomIn className="size-4" />
            </button>
          </div>
        </div>
      )}

      <div
        onClick={compact && onOpenFull ? onOpenFull : undefined}
        className={`relative overflow-hidden rounded-xl border border-dashboard-border-subtle bg-[#f8fbff] ${
          compact && onOpenFull ? "cursor-pointer hover:border-dashboard-action-primary/50" : ""
        }`}
      >
        <svg
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          className={`w-full select-none ${compact ? "h-[195px]" : "h-[360px] sm:h-[420px]"}`}
          role="img"
          aria-label="Expo hall snake-ordered judging floor map"
        >
          {/* Stage / Entrance header */}
          <rect
            x={totalW / 2 - 90}
            y={8}
            width={180}
            height={22}
            rx={6}
            fill="#E7ECF2"
          />
          <text
            x={totalW / 2}
            y={23}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="#6D7487"
            letterSpacing="0.04em"
          >
            Main Stage (Front)
          </text>

          {/* Row direction labels */}
          {["Row A (L to R)", "Row B (R to L)", "Row C (L to R)"].map((label, rIdx) => (
            <text
              key={label}
              x={padX}
              y={padY + rIdx * (spotH + rowGapY) - 10}
              fontSize="10"
              fontWeight="600"
              fill="#6D7487"
            >
              {label}
            </text>
          ))}

          {/* Snake walking path */}
          <path
            d={pathD}
            fill="none"
            stroke="#c4d6ea"
            strokeWidth="3"
            strokeDasharray="6 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Table spots */}
          {tables.map((spot) => {
            const { x, y } = spotCoords(spot.number);
            const team = teamByTable.get(spot.number);
            const isFocus = focusTable === spot.number;
            const isQueue = queueSet.has(spot.number);
            const isSeen = seenSet.has(spot.number);
            const isOff = !spot.isActive;

            let fill = "#FCFDFE";
            let stroke = "#cdddeb";
            let strokeW = 1.5;
            let textFill = "#0b2b4a";
            let subFill = "#516476";

            if (isOff) {
              fill = "#edf3fa";
              stroke = "#d6e3ef";
              textFill = "#94a3b8";
            } else if (isFocus) {
              fill = "#0b6bc4";
              stroke = "#08559c";
              strokeW = 2.5;
              textFill = "#FCFDFE";
              subFill = "#dbeeff";
            } else if (isQueue) {
              fill = "#e1effb";
              stroke = "#0b6bc4";
              strokeW = 2;
              textFill = "#08559c";
              subFill = "#2e547a";
            } else if (isSeen) {
              fill = "#e3f4e6";
              stroke = "#8cc99a";
              textFill = "#14532d";
              subFill = "#2e6b3f";
            }

            return (
              <g
                key={spot.number}
                onClick={(e) => {
                  if (onSelectSpot && !compact) {
                    e.stopPropagation();
                    onSelectSpot(spot.number);
                  }
                }}
                className={onSelectSpot && !compact ? "cursor-pointer" : undefined}
              >
                {isFocus && (
                  <rect
                    x={x - 3}
                    y={y - 3}
                    width={spotW + 6}
                    height={spotH + 6}
                    rx={10}
                    fill="none"
                    stroke="#0b6bc4"
                    strokeOpacity={0.28}
                    strokeWidth={4}
                  />
                )}
                <rect
                  x={x}
                  y={y}
                  width={spotW}
                  height={spotH}
                  rx={7}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeW}
                  strokeDasharray={isOff ? "4 3" : undefined}
                />
                <text
                  x={x + 7}
                  y={y + 18}
                  fontSize="13"
                  fontWeight="800"
                  fill={textFill}
                >
                  {spot.number}
                </text>
                <text
                  x={x + 7}
                  y={y + 34}
                  fontSize="9"
                  fontWeight="600"
                  fill={subFill}
                >
                  {isOff
                    ? "Reserve"
                    : team
                      ? team.name.length > 10
                        ? `${team.name.slice(0, 9)}…`
                        : team.name
                      : "Open"}
                </text>
                {isFocus && (
                  <text
                    x={x + 7}
                    y={y + 46}
                    fontSize="8"
                    fontWeight="700"
                    fill="#c4e0fc"
                  >
                    ● HERE
                  </text>
                )}
              </g>
            );
          })}

          {/* Judging HQ / Check-in desk at bottom */}
          <rect
            x={totalW - 180}
            y={totalH - 30}
            width={144}
            height={22}
            rx={6}
            fill="#F4F0F9"
            stroke="#c4b5ea"
          />
          <text
            x={totalW - 108}
            y={totalH - 15}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#3D1C66"
          >
            ORGANIZER HQ &amp; CHECK-IN
          </text>
        </svg>

        {compact && onOpenFull && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#FCFDFE]/95 px-2.5 py-1 text-xs font-semibold text-dashboard-text-active shadow-sm ring-1 ring-dashboard-border-default">
            <Maximize2 className="size-3" />
            Open full map
          </span>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-dashboard-text-light">
        {focusTable && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded bg-dashboard-action-primary" />
            {focusLabel} ({focusTable})
          </span>
        )}
        {queueTables.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded border-2 border-dashboard-action-primary bg-dashboard-bg-highlight" />
            Upcoming stops ({queueTables.length})
          </span>
        )}
        {seenTables.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded border border-[#8cc99a] bg-[#e3f4e6]" />
            Already judged ({seenTables.length})
          </span>
        )}
        {!tableByNumber.get(23)?.isActive && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded border border-dashed border-dashboard-border-default bg-dashboard-bg-inset" />
            Reserve / off
          </span>
        )}
      </div>
    </div>
  );
}
