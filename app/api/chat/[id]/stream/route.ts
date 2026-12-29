import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import type { NextRequest } from "next/server";
import { getRun } from "workflow/api";
import { WorkflowRunNotFoundError } from "workflow/errors";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id) {
    return Response.json({ error: "Missing workflow run ID." }, { status: 400 });
  }

  const rawStartIndex = request.nextUrl.searchParams.get("startIndex");
  const parsedStartIndex = rawStartIndex ? Number.parseInt(rawStartIndex, 10) : 0;
  const uiStartIndex =
    Number.isFinite(parsedStartIndex) && parsedStartIndex > 0
      ? parsedStartIndex
      : 0;

  try {
    const run = getRun(id);
    // Verify the run exists before opening its readable stream.
    await run.status;

    const rawStream = run.getReadable({ startIndex: 0 });
    const uiStream = rawStream.pipeThrough(
      createModelCallToUIChunkTransform({ uiStartIndex }),
    );

    return createUIMessageStreamResponse({
      stream: uiStream,
      headers: {
        "x-workflow-run-id": id,
      },
    });
  } catch (err) {
    if (err instanceof WorkflowRunNotFoundError) {
      return Response.json(
        { error: "Chat workflow run not found." },
        { status: 404 },
      );
    }
    throw err;
  }
}
