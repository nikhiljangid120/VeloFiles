import type { ListProps, ListRef } from "nsh";

export type ViewabilityListener = NonNullable<ListProps<unknown>["onViewableItemsChange"]>;

// Each mounted List reports fully visible rows along its own axis, including horizontal columns.
// Keep this out of reactive state: scrolling by hand must not reveal the selection again.
export function createListVisibility() {
  let first = Infinity;
  let last = -1;
  function reset() {
    first = Infinity;
    last = -1;
  }
  return {
    reset,
    update({ viewableItems }: Parameters<ViewabilityListener>[0]) {
      reset();
      for (const item of viewableItems) {
        first = Math.min(first, item.index);
        last = Math.max(last, item.index);
      }
    },
    reveal(list: ListRef, index: number) {
      if (index < 0 || (index >= first && index <= last)) return;
      // Before the first report, or if no row fits, align to the start.
      list.scrollToIndex({ index, viewPosition: index < first ? 0 : 1, animated: false });
    },
  };
}
