import { Trans } from "@lingui/react/macro"
import { ActionIcon, Tooltip, VisuallyHidden } from "@mantine/core"
import { TbExternalLink } from "react-icons/tb"
import { Constants } from "@/app/constants"
import { markEntry } from "@/app/entries/thunks"
import { useAppDispatch } from "@/app/store"
import type { Entry } from "@/app/types"

export function OpenExternalLink(
    props: Readonly<{
        entry: Entry
    }>
) {
    const dispatch = useAppDispatch()
    const onClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        dispatch(
            markEntry({
                entry: props.entry,
                read: true,
            })
        )
    }

    return (
        <Tooltip label={<Trans>Open link</Trans>} openDelay={Constants.tooltip.delay}>
            <ActionIcon
                component="a"
                href={props.entry.url}
                target="_blank"
                rel="noreferrer"
                onClick={onClick}
                onAuxClick={event => {
                    if (event.button === 1) onClick(event)
                }}
                style={{ zIndex: 1, position: "relative" }}
                variant="transparent"
                c="dimmed"
            >
                <TbExternalLink size={18} />
                <VisuallyHidden>
                    <Trans>Open link</Trans>
                </VisuallyHidden>
            </ActionIcon>
        </Tooltip>
    )
}
