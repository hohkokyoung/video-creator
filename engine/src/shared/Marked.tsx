import React from "react";

// Turns "Every message has *7 layers*" into text where "7 layers" gets the marked style.
export const Marked: React.FC<{ text: string; markStyle: React.CSSProperties }> = ({
  text,
  markStyle,
}) => {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("*") && part.endsWith("*") ? (
          <span key={i} style={markStyle}>
            {part.slice(1, -1)}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
};
