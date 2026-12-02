"use client";

import React from "react";
import { motion } from "framer-motion";
import { EXPERIENCE } from "@/data/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { History, Calendar, Building, Sparkles } from "lucide-react";

export function ExperienceSection() {
  return (
    <section id="experience" className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-col items-center text-center mb-16">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <History className="h-3 w-3 mr-1" />
          Platform Timeline
        </Badge>

        <h2
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          Engineering & Security Milestones
        </h2>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Key milestones across full-stack architecture, machine learning threat pipelines, and national regulatory compliance.
        </p>
      </div>

      <div className="relative border-l border-border/60 ml-4 sm:ml-32 space-y-12">
        {EXPERIENCE.map((item, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.5, delay: idx * 0.1 }}
            className="relative pl-8 sm:pl-10"
          >
            {/* Pulsing Timeline Marker */}
            <div className="absolute -left-[9px] top-1.5 h-4 w-4 rounded-full border-2 border-brand bg-background flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-brand animate-pulse" />
            </div>

            {/* Period Badge for desktop */}
            <div className="sm:absolute sm:-left-36 sm:top-1 font-mono text-xs text-muted-foreground sm:text-right sm:w-28 mb-2 sm:mb-0">
              <span className="font-semibold text-brand/90">{item.periods}</span>
            </div>

            <Card className="hover:border-brand/40 transition-all duration-300">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-xl sm:text-2xl text-foreground font-heading">
                    {item.title}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-brand font-medium">
                  <Building className="h-3.5 w-3.5" />
                  <span>{item.company}</span>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <CardDescription className="text-sm sm:text-base text-foreground/80 leading-relaxed font-sans">
                  {item.description}
                </CardDescription>

                <div className="flex flex-wrap gap-1.5 pt-2">
                  {item.skills.map((skill, sIdx) => (
                    <span
                      key={sIdx}
                      className="px-2.5 py-1 rounded-md text-xs font-mono bg-muted/60 text-muted-foreground border border-border/40"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
