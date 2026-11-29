import { For, createSignal, type Component } from "solid-js";

export const TableSizeGrid: Component<{
  rows?: number;
  cols?: number;
  onPick: (rows: number, cols: number) => void;
}> = props => {
  const [hover, setHover] = createSignal({ rows: 3, cols: 3 });
  const rowCount = () => props.rows ?? 8;
  const colCount = () => props.cols ?? 8;

  return (
    <div class="table-picker">
      <div class="table-picker__head">
        插入 {hover().rows} × {hover().cols} 表格
      </div>
      <div class="table-picker__grid">
        <For each={Array.from({ length: rowCount() }, (_, index) => index)}>
          {row => (
            <div class="table-picker__row">
              <For each={Array.from({ length: colCount() }, (_, index) => index)}>
                {col => (
                  <button
                    type="button"
                    class="table-picker__cell"
                    data-active={row < hover().rows && col < hover().cols ? "true" : undefined}
                    aria-label={`${row + 1} 行 ${col + 1} 列`}
                    onMouseEnter={() => setHover({ rows: row + 1, cols: col + 1 })}
                    onFocus={() => setHover({ rows: row + 1, cols: col + 1 })}
                    onClick={() => props.onPick(row + 1, col + 1)}
                  />
                )}
              </For>
            </div>
          )}
        </For>
      </div>
      <p class="table-picker__hint">带表头的表格 · 可随时增删行列</p>
    </div>
  );
};
