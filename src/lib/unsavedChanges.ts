// Lets pages with unsaved work (e.g. attendance marking) warn before actions that bypass
// router navigation, such as logging out. The router's useBlocker can't see those.

let unsaved = false

export const setUnsavedChanges = (value: boolean): void => {
  unsaved = value
}

export const hasUnsavedChanges = (): boolean => unsaved

/** True when it is safe to continue: nothing unsaved, or the user agreed to discard it. */
export const confirmDiscardUnsaved = (
  message = "You have unsaved attendance changes. If you log out now, they will be lost. Log out anyway?"
): boolean => !unsaved || window.confirm(message)
