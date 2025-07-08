import React, { useState } from "react";
import TextArea from "./components/jsx/TextArea";
import Button from "./components/jsx/Button";
import ResultBox from "./components/jsx/ResultBox";
import Navbar from "./components/jsx/Navbar";
import Sidepart from "./components/jsx/Sidepart";
import { ClipLoader } from "react-spinners";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import About from "./components/jsx/About";
import "./App.css";

const App = () => {
  const [userInput, setUserInput] = useState("");
  const [result, setResult] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!userInput.trim()) {
      setResult("Error: Input cannot be empty.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer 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",
        },
        body: JSON.stringify({
          model: "qwen-2.5-vl-7b-instruct:free",
          messages: [{ role: "user", content: userInput }],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || `HTTP Error: ${response.status}`);
      }

      const data = await response.json();
      const aiResponse = data.choices?.[0]?.message?.content?.trim();
      displayTypingEffect(aiResponse || "No response from AI.");
    } catch (error) {
      setResult(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const displayTypingEffect = (text) => {
    const cleanedText = text.replace(/\*/g, "");
    setResult("");
    let i = -1;
    const type = () => {
      if (i < cleanedText.length) {
        setResult((prev) => prev + cleanedText.charAt(i));
        i++;
        setTimeout(type, 10);
      }
    };
    type();
  };

  return (
    <Router>
      <Navbar />
      <Routes>
        {/* ✅ Default route for "/" */}
        <Route
          path="/"
          element={
            <div className="app">
              <h1>AI Code Generator</h1>
              <br />
              <div className="body-part">
                <div className="resultbox">
                  <ResultBox result={result} />
                </div>
              </div>
              <div className="textbtn">
                <TextArea userInput={userInput} setUserInput={setUserInput} handleSubmit={handleSubmit} />
                <Button onClick={handleSubmit} isLoading={isLoading} />
              </div>
              {isLoading && (
                <div className="loading-indicator">
                  <ClipLoader color="#36d7b7" size={35} />
                </div>
              )}
            </div>
          }
        />

        {/* ✅ About route */}
        <Route path="/about" element={<About />} />
      </Routes>
    </Router>
  );
};

export default App;
