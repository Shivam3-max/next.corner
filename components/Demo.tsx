import { endDemo, resetDemo, showDemo } from "@/lib/actions";
import Act from "./Act";
/** Admin switches between the real Corners and the demo here. */
export const DemoBar = ({ on, has }: { on: 0 | 1; has: boolean }) => on
  ? <div className="note demobar"><span><b>You are looking at the demo.</b> Shoppers open it with pin code 000000. Real shops and money are hidden.</span><Act kind="sm" run={showDemo.bind(null, false)}>Back to real Corners</Act><Act kind="ghost sm" confirm="Erase demo changes?" run={resetDemo}>Start the demo again</Act><Act kind="ghost sm" confirm="Remove the whole demo?" run={endDemo}>Remove</Act></div>
  : <div className="demolink">{has ? <Act kind="ghost sm" run={showDemo.bind(null, true)}>Show the demo</Act> : <Act kind="ghost sm" run={resetDemo}>Make a demo Corner</Act>}</div>;
