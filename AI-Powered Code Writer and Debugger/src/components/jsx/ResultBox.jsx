import React from "react";
import "../css/ResultBox.css"; // Make sure this path is correct

const ResultBox = ({ result }) => {
  return (
    <div className="result-box">
      <pre
        style={{
          background: "transparent",
          fontSize: "16px",
          whiteSpace: "pre-wrap",
          
          fontFamily: "monospace",
        }}
      >
        <code>{result}</code>
      </pre>
    </div>
  );
};

export default ResultBox;
