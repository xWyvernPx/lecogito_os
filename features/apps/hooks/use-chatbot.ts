import { useState } from 'react';

export interface Message {
    role: 'user' | 'model';
    text: string;
}

export const useChatbot = () => {
    const [messages, setMessages] = useState<Message[]>([
        { role: 'model', text: 'Greetings. I am Cogito AI (Model: Gemini 3 Pro). How can I assist you today?' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const sendMessage = async () => {
        if (!input.trim() || isLoading) return;

        const userMsg = input;
        const history = messages;
        setInput('');
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setIsLoading(true);

        try {
            const response = await fetch('/api/ai/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: userMsg, history }),
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.error || 'Error: Communication link severed. Please try again later.');
            }

            setMessages(prev => [...prev, { role: 'model', text: data.text || '' }]);
        } catch (error: any) {
            console.error("Chat Error:", error);
            setMessages(prev => [...prev, { role: 'model', text: error?.message || "Error: Communication link severed. Please try again later." }]);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        messages,
        input,
        setInput,
        isLoading,
        sendMessage
    };
};
