"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PROJECTS } from "@/data/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FolderGit2, ArrowUpRight, ShieldCheck, Zap } from "lucide-react";

export function ProjectsSection() {
  return (
    <section id="projects" className="relative py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex flex-col items-center text-center mb-16">
        <Badge variant="brand" className="mb-3 px-3 py-1 font-mono text-xs">
          <FolderGit2 className="h-3 w-3 mr-1" />
          Featured Modules
        </Badge>

        <h2
          className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-foreground"
          style={{ fontFamily: "'Bookman Old Style', 'Bookman', 'URW Bookman L', 'Palatino Linotype', serif" }}
        >
          VERTEX Architecture & Defense Engines
        </h2>

        <p className="mt-4 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed font-sans">
          Production systems providing automated threat analysis, verified digital lending discovery, and real-time consumer safeguarding.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {PROJECTS.map((project, idx) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.4, delay: idx * 0.1 }}
            className="flex"
          >
            <Card className="flex flex-col justify-between w-full group hover:border-brand/50 transition-all duration-300 hover:shadow-xl hover:shadow-brand/5">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="glow" className="text-[11px] font-mono">
                    {project.badge}
                  </Badge>
                  <span className="text-xs font-mono text-muted-foreground">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                </div>

                <CardTitle className="text-xl sm:text-2xl group-hover:text-brand transition-colors font-heading">
                  {project.title}
                </CardTitle>

                <p className="text-xs font-mono font-medium text-brand/90">
                  {project.tagline}
                </p>
              </CardHeader>

              <CardContent className="space-y-4">
                <CardDescription className="text-sm text-foreground/80 leading-relaxed font-sans">
                  {project.description}
                </CardDescription>

                <div className="p-2.5 rounded-xl bg-muted/40 border border-border/40 text-xs text-muted-foreground font-mono flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-brand shrink-0" />
                  <span className="truncate">{project.metrics}</span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {project.technologies.map((tech, tIdx) => (
                    <span
                      key={tIdx}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-background border border-border/60 text-muted-foreground"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </CardContent>

              <CardFooter className="pt-2">
                <Link href={project.link} className="w-full">
                  <Button
                    variant="outline"
                    className="w-full justify-between rounded-xl group-hover:bg-brand group-hover:text-black group-hover:border-brand transition-all"
                  >
                    <span>Launch Module</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
