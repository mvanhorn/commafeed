import { configureStore } from "@reduxjs/toolkit"
import type { AxiosResponse } from "axios"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { client } from "@/app/client"
import { loadEntries, markEntry } from "@/app/entries/thunks"
import { type RootState, reducers } from "@/app/store"
import { newFeedEntriesDiscovered, reloadTree, selectNextUnreadTreeItem } from "@/app/tree/thunks"
import type { Category, Entries, Entry, Subscription } from "@/app/types"

vi.mock(import("@/app/client"))

const createCategory = (id: string): Category => ({
    id,
    name: id,
    children: [],
    feeds: [],
    expanded: true,
    position: 0,
})

const createFeed = (id: number, unread: number): Subscription => ({
    id,
    name: String(id),
    unread,
    errorCount: 0,
    position: 0,
    feedUrl: "",
    feedLink: "",
    iconUrl: "",
    pushNotificationsEnabled: true,
})

const root = createCategory("root")

const catA = createCategory("catA")
catA.feeds.push(createFeed(1, 0), createFeed(2, 0), createFeed(3, 1))

const catB = createCategory("catB")

const catC = createCategory("catC")
catC.feeds.push(createFeed(4, 1))

root.children.push(catA, catB, catC)

const createTreeRoot = (...feeds: Subscription[]): Category => {
    const root = createCategory("root")
    const category = createCategory("category")
    category.feeds.push(...feeds)
    root.children.push(category)
    return root
}

const createEntry = (id: string, read: boolean): Entry => ({
    id,
    guid: id,
    title: id,
    content: "",
    rtl: false,
    date: 0,
    insertedDate: 0,
    feedId: "1",
    feedName: "1",
    feedUrl: "",
    feedLink: "",
    iconUrl: "",
    url: "",
    read,
    starred: false,
    markable: true,
    tags: [],
})

const treeResponse = (root: Category): AxiosResponse<Category> => ({ data: root }) as AxiosResponse<Category>

const markResponse = (): AxiosResponse<null> => ({ data: null }) as AxiosResponse<null>

describe("selectNextUnreadTreeItem", () => {
    it("selects the next unread category", async () => {
        const store = configureStore({
            reducer: reducers,
            preloadedState: {
                tree: {
                    rootCategory: root,
                },
                entries: {
                    source: {
                        type: "category",
                        id: "catA",
                    },
                },
            } as RootState,
        })

        await store.dispatch(selectNextUnreadTreeItem({ direction: "forward" }))
        expect(store.getState().redirect.to).toBe("/app/category/catC")
    })

    it("selects the previous unread category", async () => {
        const store = configureStore({
            reducer: reducers,
            preloadedState: {
                tree: {
                    rootCategory: root,
                },
                entries: {
                    source: {
                        type: "category",
                        id: "catC",
                    },
                },
            } as RootState,
        })

        await store.dispatch(selectNextUnreadTreeItem({ direction: "backward" }))
        expect(store.getState().redirect.to).toBe("/app/category/catA")
    })

    it("selects the next unread feed", async () => {
        const store = configureStore({
            reducer: reducers,
            preloadedState: {
                tree: {
                    rootCategory: root,
                },
                entries: {
                    source: {
                        type: "feed",
                        id: "1",
                    },
                },
            } as RootState,
        })

        await store.dispatch(selectNextUnreadTreeItem({ direction: "forward" }))
        expect(store.getState().redirect.to).toBe("/app/feed/3")
    })

    it("selects the previous unread feed", async () => {
        const store = configureStore({
            reducer: reducers,
            preloadedState: {
                tree: {
                    rootCategory: root,
                },
                entries: {
                    source: {
                        type: "feed",
                        id: "4",
                    },
                },
            } as RootState,
        })

        await store.dispatch(selectNextUnreadTreeItem({ direction: "backward" }))
        expect(store.getState().redirect.to).toBe("/app/feed/3")
    })
})

describe("hasNewEntries", () => {
    beforeEach(() => {
        vi.resetAllMocks()
    })

    it("sets and clear flag for a feed", async () => {
        vi.mocked(client.feed.getEntries).mockResolvedValue({
            data: {
                entries: [{ id: "3" } as Entry],
                hasMore: false,
                name: "my-feed",
                errorCount: 3,
                feedLink: "https://mysite.com/feed",
                timestamp: 123,
                ignoredReadStatus: false,
            },
        } as AxiosResponse<Entries>)

        const store = configureStore({
            reducer: reducers,
            preloadedState: {
                tree: {
                    rootCategory: root,
                },
                entries: {
                    source: {
                        type: "feed",
                        id: "1",
                    },
                },
            } as RootState,
        })

        // initial state
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].hasNewEntries).toBeFalsy()

        // increments unread count and sets hasNewEntries to true
        await store.dispatch(newFeedEntriesDiscovered({ feedId: 1, amount: 3 }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(3)
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].hasNewEntries).toBe(true)

        // reload entries and sets hasNewEntries to false
        await store.dispatch(loadEntries({ source: { type: "feed", id: "1" }, clearSearch: true }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].hasNewEntries).toBe(false)
    })
})

describe("reloadTree", () => {
    beforeEach(() => {
        vi.resetAllMocks()
    })

    it("does not restore unread counts when a tree reload requested before a mark completes", async () => {
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 1))))
        vi.mocked(client.entry.mark).mockResolvedValueOnce(markResponse())

        const store = configureStore({ reducer: reducers })
        await store.dispatch(reloadTree())
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(1)

        // a background reload is requested and its response is delayed
        let resolveStaleTree!: (response: AxiosResponse<Category>) => void
        vi.mocked(client.category.getRoot).mockReturnValueOnce(
            new Promise<AxiosResponse<Category>>(resolve => {
                resolveStaleTree = resolve
            })
        )
        const staleReload = store.dispatch(reloadTree())

        // the user reads the article while the reload is in flight
        await store.dispatch(markEntry({ entry: createEntry("1", false), read: true }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)

        // the delayed snapshot still counts the article as unread
        resolveStaleTree(treeResponse(createTreeRoot(createFeed(1, 1))))
        await staleReload
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)

        // the next fresh snapshot is applied normally
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(
            treeResponse(createTreeRoot(createFeed(1, 0), createFeed(2, 2)))
        )
        await store.dispatch(reloadTree())
        const feeds = store.getState().tree.rootCategory?.children[0].feeds
        expect(feeds).toHaveLength(2)
        expect(feeds?.[0].unread).toBe(0)
        expect(feeds?.[1].unread).toBe(2)
    })

    it("does not apply a tree reload started while marks are pending, even once the marks have settled", async () => {
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 2))))

        let resolveFirstMark!: (response: AxiosResponse<null>) => void
        let resolveSecondMark!: (response: AxiosResponse<null>) => void
        vi.mocked(client.entry.mark)
            .mockReturnValueOnce(
                new Promise<AxiosResponse<null>>(resolve => {
                    resolveFirstMark = resolve
                })
            )
            .mockReturnValueOnce(
                new Promise<AxiosResponse<null>>(resolve => {
                    resolveSecondMark = resolve
                })
            )

        const store = configureStore({ reducer: reducers })
        await store.dispatch(reloadTree())

        // two marks are waiting for the server at the same time
        const firstMark = store.dispatch(markEntry({ entry: createEntry("1", false), read: true }))
        const secondMark = store.dispatch(markEntry({ entry: createEntry("2", false), read: true }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)

        // a reload starts while both marks are pending
        let resolveStaleTree!: (response: AxiosResponse<Category>) => void
        vi.mocked(client.category.getRoot).mockReturnValueOnce(
            new Promise<AxiosResponse<Category>>(resolve => {
                resolveStaleTree = resolve
            })
        )
        const staleReload = store.dispatch(reloadTree())

        // both marks are acknowledged by the server
        resolveFirstMark(markResponse())
        await firstMark
        resolveSecondMark(markResponse())
        await secondMark

        // the delayed snapshot still counts both articles as unread
        resolveStaleTree(treeResponse(createTreeRoot(createFeed(1, 2))))
        await staleReload
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)
    })

    it("applies the next tree reload after a failed mark", async () => {
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 1))))
        vi.mocked(client.entry.mark).mockRejectedValueOnce(new Error("network error"))

        const store = configureStore({ reducer: reducers })
        await store.dispatch(reloadTree())

        // the optimistic decrement is applied while the mark is pending
        const mark = store.dispatch(markEntry({ entry: createEntry("1", false), read: true }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)
        await mark

        // the server still counts the article as unread because the mark failed
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 1))))
        await store.dispatch(reloadTree())

        const feed = store.getState().tree.rootCategory?.children[0].feeds[0]
        expect(feed?.unread).toBe(1)
        // the server count grew compared to the optimistically decremented count
        expect(feed?.hasNewEntries).toBe(true)
    })

    it("applies tree reloads after a mark skipped because the entry is already in the desired state", async () => {
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 1))))
        vi.mocked(client.entry.mark).mockResolvedValueOnce(markResponse())

        const store = configureStore({ reducer: reducers })
        await store.dispatch(reloadTree())

        // a first mark is acknowledged by the server
        await store.dispatch(markEntry({ entry: createEntry("1", false), read: true }))
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(0)

        // marking an already-read entry does not reach the server
        await store.dispatch(markEntry({ entry: createEntry("1", true), read: true }))
        expect(client.entry.mark).toHaveBeenCalledTimes(1)

        // reloads are applied again
        vi.mocked(client.category.getRoot).mockResolvedValueOnce(treeResponse(createTreeRoot(createFeed(1, 1))))
        await store.dispatch(reloadTree())
        expect(store.getState().tree.rootCategory?.children[0].feeds[0].unread).toBe(1)
    })
})
