import { List, mount, View, type ListRef } from "nsh";
import { createListVisibility } from "../../src/components/file-list/listVisibility";

mount(() => {
  const visibility = createListVisibility();
  const rows = { length: 100_000, at: (index: number) => index };
  let list: ListRef | undefined;
  return (
    <View class="flex-1">
      <View testID="offset" class="h-8" onPress={() => list?.scrollToOffset({ offset: 110, animated: false })} />
      <Each of={[2, 3, 7, 90000]}>
        {(target) => (
          <View testID={"reveal-" + target()} class="h-8" onPress={() => list && visibility.reveal(list, target())} />
        )}
      </Each>
      <List
        ref={list}
        testID="list"
        class="h-[200px]"
        each={rows}
        estimatedItemSize={40}
        viewabilityConfig={{ itemVisibleThreshold: 1 }}
        onViewableItemsChange={visibility.update}
      >
        {(item) => (
          <View
            testID={"row-" + item()}
            class={item() < 2 || item() === 90000 ? "h-[50px]" : "h-10"}
          />
        )}
      </List>
    </View>
  );
});
