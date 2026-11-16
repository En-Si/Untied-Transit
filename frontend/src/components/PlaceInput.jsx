import { useEffect, useState } from "react";
import { Autocomplete } from "@mantine/core";
import { suggestPlaces } from "../services/transitService";

export default function PlaceInput({
  label,
  placeholder,
  leftSection,
  value,
  onChange,
  required = false,
  style,
}) {
  const [options, setOptions] = useState([]);
  const trimmedValue = value.trim();
  const suggestionData = trimmedValue.length < 2 ? [] : options;

  useEffect(() => {
    if (trimmedValue.length < 2) {
      return undefined;
    }

    const timeoutId = setTimeout(async () => {
      try {
        const suggestions = await suggestPlaces(trimmedValue);
        const labels = suggestions.map((place) => place.label || place.name);
        setOptions([...new Set(labels)]);
      } catch {
        setOptions([]);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [trimmedValue]);

  return (
    <Autocomplete
      label={label}
      placeholder={placeholder}
      leftSection={leftSection}
      value={value}
      data={suggestionData}
      onChange={onChange}
      required={required}
      style={style}
    />
  );
}
