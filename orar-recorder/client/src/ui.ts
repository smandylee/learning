export function querySelector<T extends HTMLElement>(
  selector: string,
  parent: ParentNode = document,
) {
  let element = parent.querySelector<T>(selector)
  if (!element) {
    throw new Error('failed to locate element, selector: ' + selector)
  }
  return element
}
