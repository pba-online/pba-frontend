import { useRef, useState } from 'react'

export default function SearchableSelect({
  id,
  value,
  options,
  onChange,
  entityLabel = 'player',
  placeholder = 'Select a player',
  unavailableValues = new Set(),
  required = false,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const inputRef = useRef(null)
  const selectedOption = options.find((option) => option.value === String(value))
  const entityPlural = entityLabel === 'coach' ? 'coaches' : `${entityLabel}s`
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  )
  const items = [
    ...(!required ? [{ value: '', label: `No ${entityLabel} selected`, isClear: true }] : []),
    ...filteredOptions,
  ]

  function isDisabled(option) {
    return !option.isClear &&
      unavailableValues.has(option.value) &&
      option.value !== String(value)
  }

  function firstEnabledIndex(optionsToSearch = items, startIndex = 0) {
    return optionsToSearch.findIndex((option, index) =>
      index >= startIndex && !isDisabled(option)
    )
  }

  function chooseOption(option) {
    if (isDisabled(option)) return
    onChange(option.value)
    setQuery('')
    setIsOpen(false)
    setActiveIndex(-1)
    inputRef.current?.setCustomValidity('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setIsOpen(false)
      setQuery('')
      setActiveIndex(-1)
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!items.length) return
      setIsOpen(true)
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((current) => {
        let index = current < 0
          ? (direction > 0 ? -1 : 0)
          : current
        for (let count = 0; count < items.length; count += 1) {
          index = (index + direction + items.length) % items.length
          if (!isDisabled(items[index])) return index
        }
        return -1
      })
      return
    }

    if (event.key === 'Enter' && isOpen) {
      event.preventDefault()
      if (activeIndex >= 0) chooseOption(items[activeIndex])
    }
  }

  return (
    <div
      className="searchable-select"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsOpen(false)
          setQuery('')
          setActiveIndex(-1)
        }
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={isOpen && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
        placeholder={isOpen ? `Search ${entityPlural}…` : placeholder}
        value={isOpen ? query : selectedOption?.label || ''}
        required={required && !value}
        onFocus={() => {
          setQuery('')
          setIsOpen(true)
          setActiveIndex(firstEnabledIndex())
        }}
        onChange={(event) => {
          const nextQuery = event.target.value
          const matchingOptions = options.filter((option) =>
            option.label.toLocaleLowerCase().includes(nextQuery.trim().toLocaleLowerCase())
          )
          const nextItems = [
            ...(!required ? [{ value: '', label: 'No player selected', isClear: true }] : []),
            ...matchingOptions,
          ]
          setQuery(nextQuery)
          setIsOpen(true)
          setActiveIndex(firstEnabledIndex(nextItems, nextQuery.trim() && !required ? 1 : 0))
          event.target.setCustomValidity(
            required && !value && nextQuery
              ? `Choose a ${entityLabel} from the list.`
              : ''
          )
        }}
        onKeyDown={handleKeyDown}
      />
      {isOpen ? (
        <div className="searchable-select-list" id={`${id}-listbox`} role="listbox">
          {items.length ? items.map((option, index) => {
            const disabled = isDisabled(option)
            return (
              <div
                className="searchable-select-option"
                id={`${id}-option-${index}`}
                key={option.value || 'clear'}
                role="option"
                aria-selected={option.value === String(value)}
                aria-disabled={disabled}
                data-active={index === activeIndex}
                data-disabled={disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseOption(option)}
              >
                {option.label}
              </div>
            )
          }) : (
            <div className="searchable-select-empty">No {entityPlural} match your search.</div>
          )}
        </div>
      ) : null}
    </div>
  )
}
