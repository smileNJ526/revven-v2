import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Link as LinkIcon, Upload, Mic, Download, Copy, Languages } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type FormatMode = 'raw' | 'light' | 'smart';
type FileQueueItem = {
  file: File;
  status: 'pending' | 'transcribing' | 'done' | 'error';
  text?: string;
  error?: string;
};

const MAX_BULK_FILES = 5;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export default function Transcription() {
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<FileQueueItem[]>([]);
  const [transcription, setTranscription] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("Spanish");
  const [isLoading, setIsLoading] = useState(false);
  const [formatMode, setFormatMode] = useState<FormatMode>('light');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastMimeType = useRef<string>('audio/webm');
  const lastFileName = useRef<string>('audio.webm');

  const { data: profile } = useUserProfile();

  const handleUrlTranscription = async () => {
    if (!url) {
      toast.error("Please enter a URL");
      return;
    }

    setIsLoading(true);
    try {
      // Download audio from URL first
      const response = await fetch(url);
      const blob = await response.blob();
      lastMimeType.current = blob.type || 'audio/mpeg';
      lastFileName.current = url.split('/').pop()?.split('?')[0] || 'audio.mp3';
      
      // Convert to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];
        await transcribeAudio(base64Audio);
      };
      reader.readAsDataURL(blob);
    } catch (error) {
      console.error("Error transcribing URL:", error);
      toast.error("Failed to transcribe audio from URL");
      setIsLoading(false);
    }
  };

  const handleFileTranscription = async () => {
    if (files.length === 0) {
      toast.error("Please select at least one file");
      return;
    }

    const oversized = files.filter(f => f.file.size > MAX_FILE_BYTES);
    if (oversized.length > 0) {
      toast.error(`${oversized.length} file(s) exceed the 25MB limit and will be skipped.`);
    }

    setIsLoading(true);
    setTranscription("");
    const results: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      if (item.file.size > MAX_FILE_BYTES) {
        setFiles(prev => prev.map((f, idx) => idx === i ? { ...f, status: 'error', error: 'Exceeds 25MB' } : f));
        continue;
      }

      setFiles(prev => prev.map((f, idx) => idx === i ? { ...f, status: 'transcribing' } : f));

      try {
        const base64Audio = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(item.file);
        });

        const text = await transcribeOne(base64Audio, item.file.type || 'audio/mpeg', item.file.name);
        setFiles(prev => prev.map((f, idx) => idx === i ? { ...f, status: 'done', text } : f));

        if (files.length > 1) {
          results.push(`## ${item.file.name}\n\n${text}`);
        } else {
          results.push(text);
        }
        setTranscription(
          files.length > 1 ? results.join('\n\n---\n\n') : results.join('')
        );
      } catch (err: any) {
        const msg = err?.message || 'Failed';
        setFiles(prev => prev.map((f, idx) => idx === i ? { ...f, status: 'error', error: msg } : f));
        toast.error(`${item.file.name}: ${msg}`);
      }
    }

    setIsLoading(false);
    toast.success("Batch complete");
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        lastMimeType.current = 'audio/webm';
        lastFileName.current = 'recording.webm';
        // Convert to base64
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          await transcribeAudio(base64Audio);
        };
        reader.readAsDataURL(audioBlob);

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast.success("Recording started");
    } catch (error) {
      console.error("Error starting recording:", error);
      toast.error("Failed to access microphone");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsLoading(true);
      toast.success("Recording stopped, transcribing...");
    }
  };

  const transcribeOne = async (base64Audio: string, mimeType: string, fileName: string): Promise<string> => {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Transcription timeout')), 3600000)
    );
    const transcriptionPromise = supabase.functions.invoke("transcribe-audio", {
      body: { audio: base64Audio, mimeType, fileName, formatMode },
    });
    const { data, error } = await Promise.race([transcriptionPromise, timeoutPromise]) as any;
    if (error) throw error;
    if (!data || typeof data.text !== 'string') throw new Error('No transcription returned');
    if (data.text.trim().length === 0) {
      return "(No speech detected — this may be an instrumental track or the audio quality is too low for transcription.)";
    }
    return data.text;
  };

  const transcribeAudio = async (base64Audio: string) => {
    try {
      const text = await transcribeOne(base64Audio, lastMimeType.current, lastFileName.current);
      setTranscription(text);
      toast.success("Transcription complete!");
    } catch (error: any) {
      console.error("Transcription error:", error);
      if (error.message === 'Transcription timeout') {
        toast.error("Transcription exceeded 60-minute limit. Please use a shorter audio file.");
      } else {
        toast.error("Failed to transcribe audio. Please try again or use a shorter file.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(transcription);
    toast.success("Copied to clipboard!");
  };

  const downloadTranscription = () => {
    const blob = new Blob([transcription], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transcription.txt';
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded transcription!");
  };

  const handleTranslation = async () => {
    if (!transcription) {
      toast.error("No text to translate");
      return;
    }

    setIsTranslating(true);
    try {
      const { data, error } = await supabase.functions.invoke("translate-text", {
        body: { text: transcription, targetLanguage },
      });

      if (error) throw error;

      if (data.error) {
        if (data.error.includes("Rate limit")) {
          toast.error("Translation rate limit exceeded, please try again later");
        } else if (data.error.includes("Payment required")) {
          toast.error("Translation service unavailable, please contact support");
        } else {
          toast.error(data.error);
        }
        return;
      }

      setTranslatedText(data.translatedText);
      toast.success("Translation complete!");
    } catch (error) {
      console.error("Translation error:", error);
      toast.error("Failed to translate text");
    } finally {
      setIsTranslating(false);
    }
  };

  const copyTranslation = () => {
    navigator.clipboard.writeText(translatedText);
    toast.success("Translation copied to clipboard!");
  };

  const downloadTranslation = () => {
    const blob = new Blob([translatedText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `translation-${targetLanguage.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded translation!");
  };

  if (!profile?.is_elite && !profile?.is_beast && !profile?.is_admin) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>
              Audio Transcription is available for Elite and Beast members. Please upgrade your membership to access this feature.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="max-w-4xl mx-auto">
          <Card className="glass-card mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-sm bg-primary/10 flex items-center justify-center">
                  <Mic className="w-8 h-8 text-primary" />
                </div>
                  <div className="flex-1">
                    <h2>Audio Transcription</h2>
                    <p className="text-sm text-muted-foreground font-normal mt-2">
                      Transcribe audio from URLs, uploaded files, or live recordings (up to 60 minutes)
                    </p>
                  </div>
              </CardTitle>
            </CardHeader>
          </Card>

          <Card className="glass-card">
            <CardContent className="p-6">
              <div className="mb-4 space-y-2">
                <Label htmlFor="format-mode" className="text-sm font-medium">Output Style</Label>
                <Select value={formatMode} onValueChange={(v) => setFormatMode(v as FormatMode)}>
                  <SelectTrigger id="format-mode">
                    <SelectValue />
                  </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="raw">Raw (verbatim) — exact model output, best for lyrics and close review</SelectItem>
                      <SelectItem value="light">Light cleanup — punctuation & capitalization only, words preserved</SelectItem>
                      <SelectItem value="smart">Smart formatting — paragraphs & Q&A, best for spoken interviews not songs</SelectItem>
                    </SelectContent>
                </Select>
              </div>
              <Tabs defaultValue="url" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="url">
                    <LinkIcon className="w-4 h-4 mr-2" />
                    URL
                  </TabsTrigger>
                  <TabsTrigger value="file">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload
                  </TabsTrigger>
                  <TabsTrigger value="record">
                    <Mic className="w-4 h-4 mr-2" />
                    Record
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="url" className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Direct Audio URL</label>
                    <Input
                      placeholder="https://example.com/audio.mp3"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      disabled={isLoading}
                    />
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>✓ Supports: Direct audio file URLs (mp3, wav, m4a, etc.)</p>
                      <p>✗ YouTube URLs: Not supported due to YouTube's download protections.</p>
                      <p className="text-primary">For YouTube: Download the audio first using youtube-dl or an online converter, then use the Upload tab.</p>
                    </div>
                  </div>
                  <Button
                    onClick={handleUrlTranscription}
                    disabled={!url || isLoading}
                    className="w-full"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Transcribing...
                      </>
                    ) : (
                      "Transcribe URL"
                    )}
                  </Button>
                </TabsContent>

                <TabsContent value="file" className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Audio File(s) — up to {MAX_BULK_FILES}</label>
                    <Input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*,video/*"
                      multiple
                      onChange={(e) => {
                        const picked = Array.from(e.target.files || []);
                        if (picked.length > MAX_BULK_FILES) {
                          toast.error(`Max ${MAX_BULK_FILES} files at once. Only the first ${MAX_BULK_FILES} will be queued.`);
                        }
                        setFiles(
                          picked.slice(0, MAX_BULK_FILES).map(f => ({ file: f, status: 'pending' as const }))
                        );
                      }}
                      disabled={isLoading}
                    />
                    {files.length > 0 && (
                      <div className="space-y-1 mt-2">
                        {files.map((f, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 text-sm bg-muted/40 px-3 py-2 rounded-sm">
                            <div className="flex-1 min-w-0">
                              <p className="truncate">{f.file.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {(f.file.size / (1024 * 1024)).toFixed(2)} MB
                                {f.error ? ` — ${f.error}` : ''}
                              </p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-sm ${
                              f.status === 'done' ? 'bg-primary/20 text-primary' :
                              f.status === 'error' ? 'bg-destructive/20 text-destructive' :
                              f.status === 'transcribing' ? 'bg-muted text-foreground' :
                              'text-muted-foreground'
                            }`}>
                              {f.status === 'transcribing' ? '⏳ transcribing' : f.status}
                            </span>
                            {f.status === 'done' && f.text && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  navigator.clipboard.writeText(f.text!);
                                  toast.success(`Copied ${f.file.name}`);
                                }}
                              >
                                <Copy className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground space-y-1 mt-2">
                      <p><strong>Limits:</strong></p>
                      <p>• Maximum {MAX_BULK_FILES} files per batch, processed sequentially</p>
                      <p>• Maximum file size: 25MB each</p>
                      <p>• Files exceeding limits will be skipped</p>
                    <p>• For songs and sung vocals, use Raw or Light cleanup for the most faithful lyric output</p>
                    </div>
                  </div>
                  <Button
                    onClick={handleFileTranscription}
                    disabled={files.length === 0 || isLoading}
                    className="w-full"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Transcribing...
                      </>
                    ) : (
                      files.length > 1 ? `Transcribe ${files.length} Files` : "Transcribe File"
                    )}
                  </Button>
                </TabsContent>

                <TabsContent value="record" className="space-y-4">
                  <div className="text-center space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Click the button below to start recording audio
                    </p>
                    <div className="text-xs text-muted-foreground space-y-1 bg-muted/50 p-3 rounded-md">
                      <p><strong>Recording Limits:</strong></p>
                      <p>• Maximum recording duration: 10 minutes</p>
                      <p>• Recordings exceeding 10 minutes will fail</p>
                      <p>• For longer audio, split into shorter segments</p>
                    </div>
                    <Button
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isLoading && !isRecording}
                      className={`w-full ${isRecording ? 'bg-red-500 hover:bg-red-600' : ''}`}
                      size="lg"
                    >
                      {isLoading && !isRecording ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Transcribing...
                        </>
                      ) : isRecording ? (
                        <>
                          <Mic className="mr-2 h-4 w-4 animate-pulse" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="mr-2 h-4 w-4" />
                          Start Recording
                        </>
                      )}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>

              {transcription && (
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Transcription</label>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={copyToClipboard}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={downloadTranscription}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    value={transcription}
                    onChange={(e) => setTranscription(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                    placeholder="Transcription will appear here..."
                  />
                </div>
              )}

              {transcription && (
                <div className="mt-6 space-y-4 border-t pt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Languages className="w-5 h-5 text-primary" />
                    <label className="text-sm font-medium">Translation</label>
                  </div>
                  
                  <div className="flex gap-4 items-end">
                    <div className="flex-1 space-y-2">
                      <label className="text-sm font-medium">Target Language</label>
                      <Select value={targetLanguage} onValueChange={setTargetLanguage}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Spanish">Spanish</SelectItem>
                          <SelectItem value="French">French</SelectItem>
                          <SelectItem value="German">German</SelectItem>
                          <SelectItem value="Italian">Italian</SelectItem>
                          <SelectItem value="Portuguese">Portuguese</SelectItem>
                          <SelectItem value="Chinese (Simplified)">Chinese (Simplified)</SelectItem>
                          <SelectItem value="Japanese">Japanese</SelectItem>
                          <SelectItem value="Korean">Korean</SelectItem>
                          <SelectItem value="Arabic">Arabic</SelectItem>
                          <SelectItem value="Russian">Russian</SelectItem>
                          <SelectItem value="Hindi">Hindi</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <Button
                      onClick={handleTranslation}
                      disabled={isTranslating || !transcription}
                    >
                      {isTranslating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Translating...
                        </>
                      ) : (
                        <>
                          <Languages className="w-4 h-4 mr-2" />
                          Translate
                        </>
                      )}
                    </Button>
                  </div>

                  {translatedText && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">Translated Text ({targetLanguage})</label>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={copyTranslation}
                          >
                            <Copy className="w-4 h-4 mr-2" />
                            Copy
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={downloadTranslation}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Download
                          </Button>
                        </div>
                      </div>
                      <Textarea
                        value={translatedText}
                        onChange={(e) => setTranslatedText(e.target.value)}
                        className="min-h-[200px] font-mono text-sm"
                        placeholder="Translation will appear here..."
                      />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
