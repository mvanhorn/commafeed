import { Box, Flex, Space } from "@mantine/core"
import type { Entry } from "@/app/types"
import { FeedFavicon } from "@/components/content/FeedFavicon"
import { OpenExternalLink } from "@/components/content/header/OpenExternalLink"
import { Star } from "@/components/content/header/Star"
import { RelativeDate } from "@/components/RelativeDate"
import { tss } from "@/tss"
import { FeedEntryTitle } from "./FeedEntryTitle"

export interface FeedEntryHeaderProps {
    onHeaderClick: (e: React.MouseEvent) => void
    entry: Entry
    expanded: boolean
    showStarIcon?: boolean
    showExternalLinkIcon?: boolean
}

const useStyles = tss
    .withParams<{
        read: boolean
    }>()
    .create(({ colorScheme, read }) => ({
        header: {
            display: "grid",
            gridTemplateColumns: "auto minmax(0, 1fr) auto",
            alignItems: "start",
        },
        article: {
            gridArea: "1 / 1 / span 3 / -1",
            display: "grid",
            gridTemplateColumns: "subgrid",
            gridTemplateRows: "subgrid",
        },
        metadata: {
            position: "relative",
            zIndex: 1,
            gridColumn: "1 / -1",
            justifySelf: "start",
            userSelect: "text",
        },
        main: {
            position: "relative",
            zIndex: 1,
            gridColumn: 2,
            fontWeight: colorScheme === "light" && !read ? "bold" : "inherit",
        },
    }))

const useLinkStyles = tss.create({
    link: {
        color: "inherit",
        textDecoration: "none",
        "&::after": { content: '""', position: "absolute", inset: 0 },
    },
})

export function FeedEntryHeaderLink(
    props: Pick<FeedEntryHeaderProps, "entry" | "onHeaderClick"> & {
        children: React.ReactNode
        draggable?: boolean
        className?: string
    }
) {
    const { classes, cx } = useLinkStyles()
    return (
        <a
            className={cx(classes.link, props.className)}
            draggable={props.draggable}
            href={props.entry.url}
            target="_blank"
            rel="noreferrer"
            onClick={props.onHeaderClick}
            onAuxClick={props.onHeaderClick}
        >
            {props.children}
        </a>
    )
}

export function FeedEntryHeader(props: Readonly<FeedEntryHeaderProps>) {
    const { classes, cx } = useStyles({
        read: props.entry.read,
    })
    return (
        <Box className={cx("cf-header", classes.header)}>
            {props.showStarIcon && (
                <Box ml={-5} pos="relative" style={{ gridArea: "1 / 1", zIndex: 1 }}>
                    <Star entry={props.entry} />
                </Box>
            )}
            <FeedEntryHeaderLink entry={props.entry} onHeaderClick={props.onHeaderClick} className={classes.article}>
                <Box className={cx("cf-header-title", classes.main)}>
                    <FeedEntryTitle entry={props.entry} />
                </Box>
                <Flex align="center" className={cx("cf-header-subtitle", classes.metadata)}>
                    <FeedFavicon url={props.entry.iconUrl} />
                    <Space w={6} />
                    <Box c="dimmed">
                        {props.entry.feedName}
                        <span> · </span>
                        <RelativeDate date={props.entry.date} />
                    </Box>
                </Flex>
                {props.expanded && (
                    <Box className={cx("cf-header-details", classes.metadata)}>
                        {props.entry.author && <span>by {props.entry.author}</span>}
                        {props.entry.author && props.entry.categories && <span>&nbsp;·&nbsp;</span>}
                        {props.entry.categories && <span>{props.entry.categories}</span>}
                    </Box>
                )}
            </FeedEntryHeaderLink>
            {props.showExternalLinkIcon && (
                <Box style={{ gridArea: "1 / 3", zIndex: 1 }}>
                    <OpenExternalLink entry={props.entry} />
                </Box>
            )}
        </Box>
    )
}
