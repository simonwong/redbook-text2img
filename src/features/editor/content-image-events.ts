import { EditorView } from "@codemirror/view";
import {
  handleImageDrop,
  handleImagePaste,
  remapPendingImageRanges,
} from "./image-input";

export function contentImageEvents(onError: (message: string) => void) {
  return [
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) {
        return;
      }
      remapPendingImageRanges(update.view, (pos, assoc) =>
        update.changes.mapPos(pos, assoc)
      );
    }),
    EditorView.domEventHandlers({
      drop: (event, view) =>
        handleImageDrop(
          view,
          event.dataTransfer,
          view.posAtCoords({ x: event.clientX, y: event.clientY }),
          onError
        ),
      paste: (event, view) =>
        handleImagePaste(view, event.clipboardData, onError),
    }),
  ];
}
