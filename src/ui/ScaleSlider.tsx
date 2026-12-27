import { colorScheme, computed, reduceMotion, View, type JSX } from "nsh";
import { Slider } from "shadcn-nsh/slider";
import { alpha, colors } from "shadcn-nsh/theme";

export interface ScaleSliderProps {
  testID?: string;
  accessibilityLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Number of evenly spaced marks, including the two endpoints. */
  tickCount: number;
  start?: JSX.Element;
  end?: JSX.Element;
  disabled?: boolean;
  onValueChange: (value: number) => void;
  onValueCommit?: (value: number) => void;
}

const THUMB_WIDTH = 32;
const DOT_SIZE = 4;

/** A horizontal scale with optional controls at either end of the track. */
export function ScaleSlider(props: ScaleSliderProps) {
  const ticks = computed(() => Array.from({ length: props.tickCount }, (_, i) => i));
  const dark = () => colorScheme() === "dark";
  return (
    <View class="flex-row items-center gap-1 pb-2">
      {props.start}
      <View class="relative min-w-0 flex-1">
        <Slider
          testID={props.testID}
          accessibilityLabel={props.accessibilityLabel}
          min={props.min}
          max={props.max}
          step={props.step}
          value={props.value}
          disabled={props.disabled}
          onValueChange={(value) => props.onValueChange(value)}
          onValueCommit={(value) => props.onValueCommit?.(value)}
          trackStyle={{ height: 32, paddingHorizontal: THUMB_WIDTH / 2 }}
          indicatorStyle={{
            height: 6,
            borderRadius: 3,
            backgroundColor: alpha(colors.foreground, 0.12),
            boxShadow: "none",
          }}
          rangeStyle={{
            borderRadius: 3,
            backgroundColor: alpha(colors.foreground, 0.38),
            backgroundImage: "none",
            borderWidth: 0,
            boxShadow: "none",
          }}
          thumbClass={reduceMotion() || props.disabled
            ? "data-dragging:scale-100"
            : "hover:scale-105 data-dragging:scale-110"}
          thumbStyle={{
            width: THUMB_WIDTH,
            height: 22,
            borderRadius: 11,
            borderWidth: 1,
            borderColor: alpha(colors.foreground, 0.12),
            backgroundColor: dark() ? colors.foreground : colors.popover,
            boxShadow: [{
              x: 0, y: 2, blur: 5,
              color: alpha(dark() ? colors.background : colors.foreground, 0.16),
            }],
          }}
        />
        {/* The first and last marks align with the thumb centers at the limits. */}
        <View
          class="pointer-events-none absolute top-8 flex-row justify-between"
          style={{
            left: (THUMB_WIDTH - DOT_SIZE) / 2,
            right: (THUMB_WIDTH - DOT_SIZE) / 2,
            opacity: props.disabled ? 0.18 : 0.36,
          }}
        >
          <Each of={ticks()} key={(index) => String(index)}>
            {() => (
              <View class="rounded-full bg-foreground" style={{ width: DOT_SIZE, height: DOT_SIZE }} />
            )}
          </Each>
        </View>
      </View>
      {props.end}
    </View>
  );
}
