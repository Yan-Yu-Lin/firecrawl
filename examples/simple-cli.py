#!/usr/bin/env python3
"""
Simple Firecrawl CLI Tool
Usage: python simple-cli.py <command> <url>
Commands: scrape, crawl, map
"""

import sys
import json
from firecrawl import Firecrawl

# Initialize Firecrawl with your local instance
firecrawl = Firecrawl(
    api_url="http://localhost:3002"
    # api_key="your-key" # Add if you have authentication enabled
)

def scrape_url(url):
    """Scrape a single URL"""
    print(f"Scraping {url}...")
    try:
        result = firecrawl.scrape(url, formats=["markdown", "links"])
        print("\n=== Content ===")
        print(result.markdown[:1000])  # First 1000 chars
        print("\n=== Metadata ===")
        print(f"Title: {getattr(result.metadata, 'title', 'N/A')}")
        print(f"Status: {getattr(result.metadata, 'statusCode', 'N/A')}")
    except Exception as e:
        print(f"Error: {e}")

def map_website(url):
    """Map all URLs on a website"""
    print(f"Mapping {url}...")
    try:
        result = firecrawl.map(url)
        print(f"\nFound {len(result.links)} URLs:")
        for link in result.links[:10]:  # First 10 URLs
            print(f"  - {link.get('url')}")
    except Exception as e:
        print(f"Error: {e}")

def crawl_website(url):
    """Crawl a website"""
    print(f"Starting crawl of {url}...")
    try:
        result = firecrawl.crawl(
            url,
            limit=5,  # Limit to 5 pages for demo
            scrape_options={"formats": ["markdown"]}
        )
        print(f"\nCrawled {len(result.data)} pages:")
        for page in result.data:
            print(f"  - {page.metadata.get('sourceURL', 'Unknown URL')}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python simple-cli.py <command> <url>")
        print("Commands: scrape, crawl, map")
        sys.exit(1)

    command = sys.argv[1]
    url = sys.argv[2]

    if command == "scrape":
        scrape_url(url)
    elif command == "map":
        map_website(url)
    elif command == "crawl":
        crawl_website(url)
    else:
        print(f"Unknown command: {command}")
        print("Available commands: scrape, crawl, map")