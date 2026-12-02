import { MantineProvider } from "@mantine/core"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"
import { markEntry, starEntry } from "@/app/entries/thunks"
import type { Entry } from "@/app/types"
import { FeedEntry } from "./FeedEntry"

const state = {
    user: {
        localSettings: { viewMode: "detailed", fontSizePercentage: 100 },
        settings: { starIconDisplayMode: "always", externalLinkIconDisplayMode: "always" },
    },
    entries: {},
}
const dispatch = vi.fn()
vi.mock("@lingui/react", () => ({ Trans: ({ message }: { message: string }) => message }))
vi.mock("@/app/store", () => ({
    useAppSelector: (select: (value: typeof state) => unknown) => select(state),
    useAppDispatch: () => dispatch,
}))
vi.mock("@/app/entries/thunks", () => ({ markEntry: vi.fn(), starEntry: vi.fn() }))
vi.mock("./FeedEntryContextMenu", () => ({
    FeedEntryContextMenu: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock("./FeedEntryBody", () => ({ FeedEntryBody: vi.fn() }))
vi.mock("./FeedEntryFooter", () => ({ FeedEntryFooter: vi.fn() }))
vi.mock("@/components/RelativeDate", () => ({ RelativeDate: () => "Today" }))

it.each([
    ["detailed", "always"],
    ["title", "always"],
    ["cozy", "always"],
    ["title", "never"],
])("tabs through the %s header with icon visibility %s", { timeout: 15000 }, async (viewMode, visibility) => {
    vi.clearAllMocks()
    state.user.localSettings.viewMode = viewMode
    state.user.settings.starIconDisplayMode = visibility
    state.user.settings.externalLinkIconDisplayMode = visibility
    const entry = {
        id: "1",
        url: "https://example.com/article",
        title: "Article",
        iconUrl: "/icon",
        markable: true,
    } as Entry
    const onHeaderClick = vi.fn((event: React.MouseEvent) => event.preventDefault())
    const user = userEvent.setup()
    const { container } = render(
        <>
            <FeedEntry
                entry={entry}
                expanded={false}
                selected={false}
                showSelectionIndicator={false}
                onHeaderClick={onHeaderClick}
                onBodyClick={vi.fn()}
                onSwipedLeft={vi.fn()}
                contextMenuOpened={false}
                onContextMenuChange={vi.fn()}
            />
            <button type="button">Next</button>
        </>,
        { wrapper: MantineProvider }
    )
    expect(container.querySelector("a a, a button, button a, button button")).toBeNull()
    const header = screen.getByRole("link", { name: /Article/ })
    if (visibility === "always") {
        await user.tab()
        expect(container.querySelector("button")).toHaveFocus()
        await user.keyboard("{Enter}")
        expect(starEntry).toHaveBeenCalledWith({ entry, starred: true })
    }
    await user.tab()
    expect(header).toHaveFocus()
    if (visibility === "always") {
        await user.tab()
        const external = screen.getByRole("link", { name: "Open link" })
        expect(external).toHaveFocus()
        expect(external).toHaveAttribute("href", entry.url)
        await user.keyboard("{Enter}")
        expect(markEntry).toHaveBeenCalledWith({ entry, read: true })
        expect(fireEvent(external, new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true }))).toBe(
            true
        )
        expect(markEntry).toHaveBeenCalledTimes(2)
        fireEvent(external, new MouseEvent("auxclick", { button: 2, bubbles: true }))
        expect(markEntry).toHaveBeenCalledTimes(2)
    }
    await user.tab()
    expect(screen.getByText("Next")).toHaveFocus()
    expect(onHeaderClick).not.toHaveBeenCalled()
    fireEvent.click(header)
    fireEvent(header, new MouseEvent("auxclick", { button: 1, bubbles: true }))
    expect(onHeaderClick).toHaveBeenCalledTimes(2)
})
