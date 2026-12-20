"use client"

import * as React from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "cn"
import type { Option, OptionGroup } from "@nodo/core/intl/options"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"

/**
 * A real `<select>`, not the Radix one next door.
 *
 * Every form in this app is an ordinary form posted to a server action, so the
 * control has to carry its own value in the FormData without JavaScript in
 * between — which the Radix listbox does not. The whole app hand-rolled this
 * element ten times over with the same class string copy-pasted; this is that
 * string, in one place.
 *
 * Under a mouse its list is ours, drawn like the comboboxes beside it: the
 * system's menu can't be styled, and on a Mac it was a grey sheet that looked
 * like it came from another app. The `<select>` stays the control all the
 * same — it has the focus, the label, the browser's own "required", the value
 * the form posts and the reset — and only the opening is taken over: the
 * mousedown and the keys that would open the system's menu open ours instead,
 * and a choice is written back into the select with a real `change` event, so
 * every `onChange` reads it as if the user had picked it there. Under a finger
 * nothing is taken over: the phone's own picker is the better one.
 */
/**
 * Re-applies the selection after the form is reset.
 *
 * A `<select>` keeps its selection as DOM state, not as an attribute React
 * re-renders — so when a form is reset, the browser falls back to the first
 * option. React sees nothing changed and re-renders nothing, and the control
 * is left showing a value nobody chose.
 *
 * React resets the form on its own every time a server action settles, which
 * is where this bites: saving a quote in AUD left the picker reading AED, the
 * alphabetically first currency, over a record that had been stored correctly.
 *
 * Deferred by a microtask because the `reset` event fires *before* the controls
 * are cleared; restoring inside the handler would be undone a moment later.
 */
function useSelectionSurvivesReset(
  ref: React.RefObject<HTMLSelectElement | null>,
  wanted: string | number | readonly string[] | undefined,
) {
  React.useEffect(() => {
    const element = ref.current
    const form = element?.form
    if (!element || !form || wanted === undefined) return

    const restore = () => {
      queueMicrotask(() => {
        element.value = String(wanted)
      })
    }

    form.addEventListener("reset", restore)
    return () => form.removeEventListener("reset", restore)
  }, [ref, wanted])
}

type ListItem = { value: string; label: string; disabled: boolean; group: string | null }

/** The options as the select holds them, whether they came as props or as children. */
function readItems(select: HTMLSelectElement): ListItem[] {
  return Array.from(select.options).map((option) => ({
    value: option.value,
    label: option.text,
    disabled: option.disabled,
    group: option.parentElement instanceof HTMLOptGroupElement ? option.parentElement.label : null,
  }))
}

/** Asked at the moment of the click, not at render: a laptop can have both. */
const underMouse = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches

/** Written the way a user's pick would be, so React's `onChange` fires. */
function pick(select: HTMLSelectElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set
  setValue?.call(select, value)
  select.dispatchEvent(new Event("input", { bubbles: true }))
  select.dispatchEvent(new Event("change", { bubbles: true }))
}

const OPEN_KEYS = new Set([" ", "Enter", "ArrowDown", "ArrowUp"])

function NativeSelect({
  className,
  options,
  groups,
  placeholder,
  children,
  ref: externalRef,
  ...props
}: Omit<React.ComponentProps<"select">, "children"> & {
  /** A flat list. */
  options?: Option[]
  /** Or a grouped one, for lists too long to scan in one go. */
  groups?: OptionGroup[]
  /** An empty leading entry, for "no lead", "pick one"… */
  placeholder?: string
  children?: React.ReactNode
}) {
  const ref = React.useRef<HTMLSelectElement>(null)

  // Whichever the caller is using to say what should be selected.
  useSelectionSurvivesReset(ref, props.value ?? props.defaultValue)

  const listId = React.useId()
  const anchor = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [items, setItems] = React.useState<ListItem[]>([])
  const [selected, setSelected] = React.useState<string | null>(null)
  const [active, setActive] = React.useState(-1)
  const [width, setWidth] = React.useState<number>()
  const typed = React.useRef({ text: "", at: 0 })
  // Closed by a press somewhere else: that press decides where the focus goes.
  const leftFor = React.useRef(false)

  const openList = () => {
    const select = ref.current
    if (!select) return
    leftFor.current = false
    const list = readItems(select)
    setItems(list)
    setSelected(select.value)
    setActive(Math.max(0, select.selectedIndex))
    setWidth(anchor.current?.offsetWidth)
    setOpen(true)
  }

  const close = () => {
    setOpen(false)
  }

  const choose = (index: number) => {
    const item = items[index]
    const select = ref.current
    if (!item || item.disabled || !select) return
    if (select.value !== item.value) pick(select, item.value)
    close()
  }

  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < items.length; i += by) if (!items[i].disabled) return i
    return from
  }

  const onListKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") setActive((i) => step(i, 1))
    else if (event.key === "ArrowUp") setActive((i) => step(i, -1))
    else if (event.key === "Home") setActive(step(-1, 1))
    else if (event.key === "End") setActive(step(items.length, -1))
    else if (event.key === "Enter" || event.key === " ") choose(active)
    else if (event.key === "Tab") close()
    else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // Typing jumps to the first option that starts with what was typed, as
      // the system's list does; a pause starts the word again.
      const now = event.timeStamp
      typed.current = { text: (now - typed.current.at > 600 ? "" : typed.current.text) + event.key.toLowerCase(), at: now }
      const found = items.findIndex((item) => !item.disabled && item.label.toLowerCase().startsWith(typed.current.text))
      if (found >= 0) setActive(found)
    } else return
    event.preventDefault()
  }

  React.useEffect(() => {
    if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: "nearest" })
  }, [open, active, listId])

  return (
    // `relative` is this element's own doing, same reason as `Button`: a
    // positioned child needs somewhere to hang (see the hidden-controls note
    // in CLAUDE.md). The chevron below is that child.
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchor} className="relative">
          <select
            data-slot="native-select"
            ref={(element) => {
              ref.current = element
              if (typeof externalRef === "function") externalRef(element)
              else if (externalRef) externalRef.current = element
            }}
            className={cn(
              // `appearance-none` drops the browser's own caret, which sat flush
              // against the border with no padding able to move it — on macOS in
              // particular, it's drawn as OS chrome that ignores `padding-right`
              // entirely. `pr-8` makes room for the one drawn below instead.
              "flex h-10 w-full appearance-none rounded-lg border border-input bg-field pl-4 pr-8 text-sm transition-[color,box-shadow] outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
              "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
              "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
              className
            )}
            {...props}
            aria-expanded={open || undefined}
            aria-controls={open ? listId : undefined}
            onMouseDown={(event) => {
              props.onMouseDown?.(event)
              if (event.defaultPrevented || event.button !== 0 || props.disabled || !underMouse()) return
              event.preventDefault()
              event.currentTarget.focus()
              // A second press on the box closes it, as the system's menu does.
              if (open) close()
              else openList()
            }}
            onKeyDown={(event) => {
              props.onKeyDown?.(event)
              if (event.defaultPrevented || !OPEN_KEYS.has(event.key) || !underMouse()) return
              event.preventDefault()
              openList()
            }}
          >
            {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
            {options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
            {groups?.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {children}
          </select>
          {/* Drawn ourselves rather than left to the browser: a real element
              picks up `text-muted-foreground`'s theme value, which a background
              image on the select couldn't — `currentColor` inside one doesn't
              resolve to the control's own colour the way it would inline. */}
          <ChevronDown
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground",
              props.disabled && "opacity-50"
            )}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={4}
        style={{ minWidth: width }}
        className="max-h-72 w-auto max-w-[min(32rem,calc(100vw-2rem))] overflow-y-auto p-1.5"
        // The list takes the keys while it is open, and hands the focus back to
        // the select when it closes — the select is still the control. Unless
        // it closed because somebody pressed something else: pulling the focus
        // back then steals it from that — a second select beside this one
        // opened its list, lost the focus to this one, and closed again.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          document.getElementById(listId)?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (!leftFor.current) ref.current?.focus()
        }}
        // The box itself isn't "outside": its own mousedown decides.
        onInteractOutside={(event) => {
          if (anchor.current?.contains(event.target as Node)) event.preventDefault()
          else leftFor.current = true
        }}
      >
        <div
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          onKeyDown={onListKeyDown}
          className="outline-none"
        >
          {items.map((item, index) => (
            <React.Fragment key={`${item.group ?? ""}:${item.value}:${index}`}>
              {item.group !== null && item.group !== items[index - 1]?.group ? (
                <div role="presentation" className="px-2 pt-2.5 pb-1 text-label text-muted-foreground">
                  {item.group}
                </div>
              ) : null}
              <div
                id={`${listId}-${index}`}
                role="option"
                aria-selected={item.value === selected}
                aria-disabled={item.disabled || undefined}
                onMouseMove={() => !item.disabled && setActive(index)}
                onClick={() => choose(index)}
                className={cn(
                  "flex cursor-default items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm select-none",
                  index === active && "bg-accent text-accent-foreground",
                  item.value === "" && "text-muted-foreground",
                  item.disabled && "opacity-50",
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.value === selected ? <Check className="size-4 shrink-0" /> : null}
              </div>
            </React.Fragment>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { NativeSelect }
