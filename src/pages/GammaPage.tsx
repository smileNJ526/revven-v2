import { GammaGenerator } from "@/components/GammaGenerator";

const GammaPage = () => {
  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <GammaGenerator />
      </div>
    </div>
  );
};

export default GammaPage;
