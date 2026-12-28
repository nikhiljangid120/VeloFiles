import { List, mount, signal, Text, View, type ListRef } from "nsh";
import { createMarqueeController } from "../../src/components/file-list/marqueeSelection";
import { createListVisibility } from "../../src/components/file-list/listVisibility";

mount(() => {
  const visibility = createListVisibility();
  const rows = { length: 100_000, at: (index: number) => index };
  let list: ListRef | undefined;
  const rangeText = signal("");
  const marquee = createMarqueeController({
    pane: () => "left",
    getListRef: () => list,
    estimateContentHeight: () => rows.length * 40,
    hitTest: (_, _width, range) => {
      rangeText.set(range.start + ".." + range.end);
      return [];
    },
  });
  return (
    <View class="flex-1">
      <View testID="offset" class="h-8" onPress={() => list?.scrollToOffset({ offset: 110, animated: false })} />
      <Each of={[2, 3, 7, 90000]}>
        {(target) => (
          <View testID={"reveal-" + target()} class="h-8" onPress={() => list && visibility.reveal(list, target())} />
        )}
      </Each>
      <View
        class="h-[200px]"
        ref={(r) => marquee.setContainerRef(r)}
        onLayout={(e) => marquee.onContainerLayout(e.bounds.size.width, e.bounds.size.height)}
        onTouchStartCapture={marquee.onTouchStartCapture}
        onMoveShouldSetResponder={marquee.onMoveShouldSetResponder}
        onResponderGrant={marquee.onResponderGrant}
        onResponderMove={marquee.onResponderMove}
        onResponderRelease={marquee.onResponderRelease}
        onResponderTerminate={marquee.onResponderTerminate}
      >
        <List
          ref={list}
          testID="list"
          class="h-[200px]"
          each={rows}
          estimatedItemSize={40}
          viewabilityConfig={{ itemVisibleThreshold: 1 }}
          onViewableItemsChange={visibility.update}
          onScroll={(e) => marquee.onScroll(e.offset.y, e.size.height, e.contentSize.height)}
        >
          {(item, index) => (
            <View
              ref={(r) => marquee.trackRow(r, index)}
              testID={"row-" + item()}
              class={item() < 2 || item() === 90000 ? "h-[50px]" : "h-10"}
            />
          )}
        </List>
      </View>
      <Text>{rangeText()}</Text>
    </View>
  );
});
