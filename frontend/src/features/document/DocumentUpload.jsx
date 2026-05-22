import { useState } from 'react';
import { Link } from 'react-router-dom';
import './document-upload.scss';

export default function DocumentUpload() {
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [submittedQuiz, setSubmittedQuiz] = useState(false);

  const acceptedFormats = ['.pdf', '.docx'];
  const maxFileSize = 10 * 1024 * 1024; // 10MB

  const validateFile = (file) => {
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!acceptedFormats.includes(fileExtension)) {
      setError(`Invalid file format. Accepted formats: ${acceptedFormats.join(', ')}`);
      return false;
    }

    if (file.size > maxFileSize) {
      setError('File size exceeds 10MB limit.');
      return false;
    }

    return true;
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setError('');
    setMessage('');

    const droppedFiles = [...e.dataTransfer.files];
    addFiles(droppedFiles);
  };

  const handleChange = (e) => {
    setError('');
    setMessage('');
    const selectedFiles = [...e.target.files];
    addFiles(selectedFiles);
  };

  const addFiles = (newFiles) => {
    newFiles.forEach((file) => {
      if (validateFile(file)) {
        setFiles((prev) => [...prev, file]);
      }
    });
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };
  const handleAnswerSelect = (questionIndex, optionIndex) => {
  if (submittedQuiz) return;

  setSelectedAnswers((prev) => ({
    ...prev,
    [questionIndex]: optionIndex,
  }));
};

const handleQuizSubmit = () => {
  let totalScore = 0;

  questions.forEach((question, index) => {
    if (selectedAnswers[index] === question.correctIndex) {
      totalScore++;
    }
  });

  setScore(totalScore);
  setSubmittedQuiz(true);
};

const resetQuiz = () => {
  setSelectedAnswers({});
  setScore(null);
  setSubmittedQuiz(false);
};
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (files.length === 0) {
      setError('Please select at least one document.');
      return;
    }

    setUploading(true);
    setError('');
    setMessage('');

    try {
      const formData = new FormData();
      files.forEach((file) => {
        formData.append('documents', file);
      });

      const response = await fetch('/api/upload/documents', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const data = await response.json();
      
      if (!response.ok) {
        setError(data.message || 'Upload failed.');
        setQuestions([]);
        setUploading(false);
        return;
      }

      setMessage('Documents processed successfully!');
      setQuestions(data.questions || []);
      setFiles([]);
      setTimeout(() => {
        setMessage('');
      }, 3000);
    } catch (err) {
      setQuestions([]);
      setError('Unable to upload documents. Please try again later.');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-container">
      <div className="upload-wrapper">
        <div className="upload-box">
          {/* Header */}
          <div className="upload-header">
            <h1 className="upload-title">Upload Documents</h1>
            <p className="upload-subtitle">
              Upload PDF or DOCX documents to generate quiz questions
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="upload-form">
            {/* Drag and Drop Area */}
            <div
              className={`drag-drop-area ${dragActive ? 'active' : ''}`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <svg
                className="upload-icon"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10"
                />
              </svg>
              <div className="upload-text">
                <p className="upload-main-text">
                  Drag and drop your documents here
                </p>
                <p className="upload-sub-text">or</p>
              </div>
              <input
                type="file"
                id="file-input"
                className="file-input"
                onChange={handleChange}
                accept=".pdf,.docx"
                multiple
              />
              <label htmlFor="file-input" className="browse-button">
                Browse Files
              </label>
              <p className="file-requirements">
                Accepted formats: PDF, DOCX (Max 10MB per file)
              </p>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="file-list">
                <h3 className="file-list-title">Selected Files ({files.length})</h3>
                <ul className="files">
                  {files.map((file, index) => (
                    <li key={index} className="file-item">
                      <div className="file-info">
                        <svg
                          className="file-icon"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                        </svg>
                        <div className="file-details">
                          <span className="file-name">{file.name}</span>
                          <span className="file-size">
                            {(file.size / 1024).toFixed(2)} KB
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="remove-button"
                        onClick={() => removeFile(index)}
                        aria-label="Remove file"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              className="upload-button"
              disabled={uploading || files.length === 0}
            >
              {uploading ? 'Uploading...' : 'Upload Documents'}
            </button>

            {/* Messages */}
            {error && <div className="upload-error">{error}</div>}
            {message && <div className="upload-success">{message}</div>}
          </form>

          {questions.length > 0 && (
  <div className="question-results">
    <h2 className="question-results-title">
      Generated MCQ Questions
    </h2>

    <div className="questions-grid">
      {questions.map((question, index) => (
        <div key={index} className="question-card">
          <h3 className="question-title">
            {index + 1}. {question.question}
          </h3>

          <ul className="option-list">
            {question.options.map((option, optionIndex) => {
              const isSelected =
                selectedAnswers[index] === optionIndex;

              const isCorrect =
                optionIndex === question.correctIndex;

              const isWrongSelected =
                submittedQuiz &&
                isSelected &&
                !isCorrect;

              return (
                <li
                  key={optionIndex}
                  className={`option-item
                    ${isSelected ? 'selected' : ''}
                    ${submittedQuiz && isCorrect ? 'correct' : ''}
                    ${isWrongSelected ? 'wrong' : ''}
                  `}
                  onClick={() =>
                    handleAnswerSelect(index, optionIndex)
                  }
                >
                  <span className="option-label">
                    {String.fromCharCode(65 + optionIndex)}
                  </span>

                  {option}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>

    <div className="quiz-actions">
      {!submittedQuiz ? (
        <button
          className="submit-quiz-button"
          onClick={handleQuizSubmit}
        >
          Submit Quiz
        </button>
      ) : (
        <div className="score-section">
          <h2>
            Your Score: {score} / {questions.length}
          </h2>

          <button
            className="retry-button"
            onClick={resetQuiz}
          >
            Retry Quiz
          </button>
        </div>
      )}
    </div>
  </div>
)}

          {/* Footer */}
          <div className="upload-footer">
            <p>
              Go back to{' '}
              <Link to="/login" className="footer-link">
                home
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
