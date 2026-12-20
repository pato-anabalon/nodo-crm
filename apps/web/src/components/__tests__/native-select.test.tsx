import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";

/*
 * Radix's popper keeps re-measuring in jsdom once it opens after mount, and the
 * flood of updates starves every timer, so any test that opens one hangs. What
 * is tested here is the select's own logic, not the positioning: the popover
 * is stood in for by one that shows its content while open and runs the same
 * focus hooks.
 */
jest.mock("@/components/ui/popover", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const Open = React.createContext<{ open: boolean; setOpen: (open: boolean) => void }>({ open: false, setOpen: () => {} });
  type ContentProps = {
    children: React.ReactNode;
    onOpenAutoFocus?: (event: Event) => void;
    onCloseAutoFocus?: (event: Event) => void;
  };
  function PopoverContent({ children, onOpenAutoFocus, onCloseAutoFocus }: ContentProps) {
    const { open } = React.useContext(Open);
    const wasOpenRef = React.useRef(false);
    React.useEffect(() => {
      if (open) onOpenAutoFocus?.(new Event("focus", { cancelable: true }));
      else if (wasOpenRef.current) onCloseAutoFocus?.(new Event("focus", { cancelable: true }));
      wasOpenRef.current = open;
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
    return open ? <div>{children}</div> : null;
  }
  return {
    Popover: ({ open, onOpenChange, children }: { open: boolean; onOpenChange: (open: boolean) => void; children: React.ReactNode }) => (
      <Open.Provider value={{ open, setOpen: onOpenChange }}>{children}</Open.Provider>
    ),
    PopoverAnchor: ({ children }: { children: React.ReactNode }) => children,
    PopoverContent,
  };
});

// Alphabetical, like the real currency list: the first option is the one the
// control falls back to, and it is never the one anybody meant.
const OPTIONS = [
  { value: "AED", label: "AED" },
  { value: "AUD", label: "AUD" },
  { value: "NZD", label: "NZD" },
];

function Controlled({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <form>
      <NativeSelect
        aria-label="currency"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        options={OPTIONS}
      />
      <output data-testid="state">{value}</output>
    </form>
  );
}

const reset = async (element: HTMLElement) =>
  act(async () => {
    (element as HTMLSelectElement).form!.reset();
  });

/**
 * React resets the form by itself every time a server action settles, so this
 * is not an edge case — it is what happens on every save. The record was always
 * stored correctly; it was the control that lied about it afterwards.
 */
describe("NativeSelect: the selection survives a form reset", () => {
  it("keeps the chosen value instead of falling back to the first option", async () => {
    const user = userEvent.setup();
    render(<Controlled initial="NZD" />);
    const select = screen.getByLabelText("currency");

    await user.selectOptions(select, "AUD");
    await reset(select);

    expect(select).toHaveValue("AUD");
  });

  it("leaves the state alone, so the control and the state still agree", async () => {
    const user = userEvent.setup();
    render(<Controlled initial="NZD" />);
    const select = screen.getByLabelText("currency");

    await user.selectOptions(select, "AUD");
    await reset(select);

    expect(screen.getByTestId("state")).toHaveTextContent("AUD");
    expect(select).toHaveValue("AUD");
  });

  it("returns an uncontrolled select to its default, not to the first option", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <NativeSelect aria-label="currency" defaultValue="NZD" options={OPTIONS} />
      </form>,
    );
    const select = screen.getByLabelText("currency");

    await user.selectOptions(select, "AUD");
    await reset(select);

    expect(select).toHaveValue("NZD");
  });

  it("falls back to the placeholder when that is what the field started on", async () => {
    const user = userEvent.setup();
    render(
      <form>
        <NativeSelect aria-label="lead" defaultValue="" placeholder="No lead" options={OPTIONS} />
      </form>,
    );
    const select = screen.getByLabelText("lead");

    await user.selectOptions(select, "AUD");
    await reset(select);

    expect(select).toHaveValue("");
  });
});

/**
 * Under a mouse the system's menu is replaced by ours; the select is still the
 * control, so what is picked in the list has to arrive exactly as a pick in the
 * select would — the state, the FormData and the `onChange` all agree.
 */
describe("NativeSelect: its own list under a mouse", () => {
  const pointer = (fine: boolean) =>
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({ matches: fine && query === "(pointer: fine)", media: query, addEventListener() {}, removeEventListener() {} }),
    });

  const list = () => document.querySelector<HTMLElement>('[role="listbox"]')
  const option = (label: string) =>
    Array.from(list()?.querySelectorAll<HTMLElement>('[role="option"]') ?? []).find((o) => o.textContent === label)!

  const press = (element: HTMLElement) => act(async () => void fireEvent.mouseDown(element, { button: 0 }));
  const key = (element: Element, k: string) => act(async () => void fireEvent.keyDown(element, { key: k }));

  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("opens its list instead of the system's, and a pick reaches onChange", async () => {
    pointer(true);
    render(<Controlled initial="NZD" />);
    const select = screen.getByLabelText("currency");

    await press(select);
    expect(list()).not.toBeNull();
    expect(option("NZD")).toHaveAttribute("aria-selected", "true");

    await act(async () => void fireEvent.click(option("AUD")));

    expect(list()).toBeNull();
    expect(select).toHaveValue("AUD");
    expect(screen.getByTestId("state")).toHaveTextContent("AUD");
  });

  it("walks with the keys, picks with Enter and gives the focus back", async () => {
    pointer(true);
    render(<Controlled initial="AED" />);
    const select = screen.getByLabelText("currency");

    select.focus();
    await key(select, "ArrowDown");
    await key(list()!, "ArrowDown");
    await key(list()!, "ArrowDown");
    await key(list()!, "Enter");

    expect(select).toHaveValue("NZD");
    expect(screen.getByTestId("state")).toHaveTextContent("NZD");
    expect(select).toHaveFocus();
  });

  it("jumps to what is typed", async () => {
    pointer(true);
    render(<Controlled initial="AED" />);
    const select = screen.getByLabelText("currency");

    await press(select);
    await key(list()!, "n");
    await key(list()!, "Enter");

    expect(select).toHaveValue("NZD");
  });

  it("lists options given as children, with their groups", async () => {
    pointer(true);
    render(
      <NativeSelect aria-label="period" defaultValue="m">
        <optgroup label="Short">
          <option value="w">Week</option>
          <option value="m">Month</option>
        </optgroup>
      </NativeSelect>,
    );

    await press(screen.getByLabelText("period"));

    expect(list()).toHaveTextContent("Short");
    expect(Array.from(list()!.querySelectorAll('[role="option"]')).map((o) => o.textContent)).toEqual(["Week", "Month"]);
  });

  it("leaves a finger to the system's picker", async () => {
    pointer(false);
    render(<Controlled initial="NZD" />);

    await press(screen.getByLabelText("currency"));

    expect(list()).toBeNull();
  });
});
