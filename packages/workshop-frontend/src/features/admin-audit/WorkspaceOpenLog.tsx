import { useEffect, useId, useState } from 'react'
import { Button, Table } from '@cloudflare/kumo'
import { ArrowsClockwise, CaretLeft, CaretRight } from '@phosphor-icons/react'
import type { RpcStub } from 'capnweb'
import type { AdminApi, WorkspaceOpenAuditPage } from '@gadgets/workshop-shared/api'
import { logRpcFailure } from '../../rpcErrors'
import { formatFullTimestamp } from '../../utils/formatTimestamp'
import { AUDIT_PAGE_SIZE } from './AuditLog'

type Request = { cursors: string[] }
type Answer = { admin: RpcStub<AdminApi>; request: Request; page: WorkspaceOpenAuditPage | null }

export const WorkspaceOpenLog = ({ admin, className }: { admin: RpcStub<AdminApi>; className: string }) => {
  const heading = useId()
  const [request, setRequest] = useState<Request>({ cursors: [] })
  const [answer, setAnswer] = useState<Answer | null>(null)
  const { cursors } = request
  const cursor = cursors.at(-1)
  const pageNumber = cursors.length + 1

  useEffect(() => {
    let current = true
    admin.listWorkspaceOpenAudit({ cursor, limit: AUDIT_PAGE_SIZE }).then(
      (page) => { if (current) setAnswer({ admin, request, page }) },
      (err: unknown) => {
        if (!current) return
        logRpcFailure('Failed to load the workspace opens log:', err)
        setAnswer({ admin, request, page: null })
      },
    )
    return () => { current = false }
  }, [admin, cursor, request])

  const currentAnswer = answer?.admin === admin ? answer : null
  const busy = currentAnswer?.request !== request
  const page = currentAnswer?.page ?? null
  const nextCursor = page?.nextCursor
  const showPages = pageNumber > 1 || nextCursor !== undefined
  const reload = () => { if (!busy) setRequest({ cursors }) }
  const canGoNewer = !busy && pageNumber > 1
  const canGoOlder = !busy && nextCursor !== undefined

  return (
    <section className={`${className} space-y-4`} aria-labelledby={heading}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 id={heading} className="text-lg font-semibold text-kumo-strong">Workspace opens</h2>
          <p className="text-sm text-kumo-subtle mt-0.5">
            Authorized workspace opens, including reconnects. Does not include admin inspections or
            indicate that the workspace finished loading in the browser.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={ArrowsClockwise}
          aria-label="Refresh workspace opens"
          loading={busy && page !== null}
          disabled={busy}
          onClick={reload}
        >
          Refresh
        </Button>
      </div>

      {busy && !page?.records.length ? (
        <p role="status" className="py-8 text-center text-sm text-kumo-subtle">Loading workspace opens…</p>
      ) : page === null ? (
        <p role="alert" className="py-8 text-center text-sm text-kumo-danger">
          Couldn’t load workspace opens. Use Refresh to try again.
        </p>
      ) : page.records.length === 0 ? (
        <p className="py-8 text-center text-sm text-kumo-subtle">
          {pageNumber > 1 ? 'No older workspace opens.' : 'No workspace opens are recorded yet.'}
        </p>
      ) : (
        <div className={`overflow-x-auto${busy ? ' opacity-60' : ''}`} aria-busy={busy}>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Time</Table.Head>
                <Table.Head>Actor</Table.Head>
                <Table.Head>Workspace ID</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {page.records.map(({ at, actor, workspaceId }, index) => (
                <Table.Row key={`${cursor ?? ''}:${index}`}>
                  <Table.Cell className="whitespace-nowrap">
                    <time dateTime={at.toISOString()} title={at.toISOString()}>{formatFullTimestamp(at)}</time>
                  </Table.Cell>
                  <Table.Cell>{actor}</Table.Cell>
                  <Table.Cell>{workspaceId}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      )}

      {showPages && (
        <nav className="flex items-center justify-between gap-4" aria-label="Workspace opens pages">
          <Button
            variant="secondary"
            size="sm"
            icon={CaretLeft}
            aria-disabled={!canGoNewer}
            onClick={() => { if (canGoNewer) setRequest({ cursors: cursors.slice(0, -1) }) }}
          >
            Newer
          </Button>
          <span className="text-sm text-kumo-subtle" aria-live="polite">Page {pageNumber}</span>
          <Button
            variant="secondary"
            size="sm"
            aria-disabled={!canGoOlder}
            onClick={() => { if (canGoOlder) setRequest({ cursors: [...cursors, nextCursor] }) }}
          >
            Older
            <CaretRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </section>
  )
}
