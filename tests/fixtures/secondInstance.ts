import { host } from "nsh";
import { Application } from "nsh/desktop";

// nsh/test exposes app.reopen() but no secondInstance event. Install this before
// App mounts so host.send can exercise the real listener in this fixture only.
const on = Application.on;
Application.on = (event, listener) => {
  if (event === "secondInstance") {
    return host.on(event, listener as (payload: unknown) => void);
  }
  return Reflect.apply(on, Application, [event, listener]);
};
